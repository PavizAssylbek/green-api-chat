import { allSettled, fork, scopeBind } from 'effector'
import { expect, it, vi } from 'vitest'
import { $session } from '@/entities/session'
import {
  $activeChat,
  $chats,
  chatOpened,
  contactResolved,
  draftChanged,
  eventReceived,
} from '@/entities/chat'
import { sendRequested } from './store'

const first = '12345678901@c.us'
const second = '12345678902@c.us'

function setup(sendMessage: () => Promise<string>) {
  const api = {
    sendMessage,
    checkInstance: vi.fn(),
    checkWhatsapp: vi.fn(),
    receiveNotification: vi.fn(),
    deleteNotification: vi.fn(),
  }
  const controller = new AbortController()
  const session = {
    api,
    signal: controller.signal,
    disconnect: vi.fn(),
  }
  const scope = fork({ values: [[$session, session]] })
  const open = scopeBind(chatOpened, { scope })
  const edit = scopeBind(draftChanged, { scope })
  open(first)
  edit({ chatId: first, text: 'Привет' })
  return { scope, open, edit, controller }
}

it('keeps the original destination, deduplicates rapid submits and preserves the other draft', async () => {
  const send = vi.fn(async () => 'm1')
  const { scope, open, edit } = setup(send)
  const submit = scopeBind(sendRequested, { scope })
  submit()
  submit()
  open(second)
  edit({ chatId: second, text: 'Черновик' })
  await allSettled(scope)
  expect(send).toHaveBeenCalledTimes(1)
  expect(send).toHaveBeenCalledWith(first, 'Привет', expect.any(AbortSignal))
  expect(scope.getState($activeChat)).toMatchObject({
    id: second,
    draft: 'Черновик',
    messages: [],
  })
  open(first)
  expect(scope.getState($activeChat)).toMatchObject({
    draft: '',
    pendingSends: 0,
    messages: [{ id: 'm1', text: 'Привет' }],
  })
  expect(fork().getState($chats)).toEqual([])
})

it('keeps text after an uncertain send and never retries automatically', async () => {
  const send = vi.fn().mockRejectedValue(new Error('secret'))
  const { scope } = setup(send)
  await allSettled(sendRequested, { scope })
  expect(send).toHaveBeenCalledTimes(1)
  const chat = scope.getState($activeChat)
  expect(chat).toMatchObject({ draft: 'Привет', pendingSends: 0, messages: [] })
  expect(chat?.error).toContain('проверьте доставку')
  expect(chat?.error).not.toContain('secret')
})

it('merges an echo and early status with the send response regardless of arrival order', async () => {
  const { scope } = setup(async () => 'm1')
  const receive = scopeBind(eventReceived, { scope })
  const submit = scopeBind(sendRequested, { scope })
  submit()
  receive({ type: 'status', chatId: first, id: 'm1', status: 'read' })
  receive({
    type: 'message',
    message: {
      chatId: first,
      id: 'm1',
      text: 'Привет',
      timestamp: 1,
      direction: 'out',
      status: 'queued',
    },
  })
  await allSettled(scope)
  receive({ type: 'status', chatId: first, id: 'm1', status: 'failed' })
  expect(scope.getState($activeChat)?.messages).toMatchObject([
    { id: 'm1', status: 'read' },
  ])
})

it('counts repeated delivery only once per chat and sorts by sender time', () => {
  const { scope, open } = setup(vi.fn())
  const receive = scopeBind(eventReceived, { scope })
  const message = {
    chatId: second,
    id: 'a',
    text: 'Ответ',
    direction: 'in' as const,
    timestamp: 2000,
  }
  receive({ type: 'message', message })
  receive({ type: 'message', message })
  receive({ type: 'message', message: { ...message, chatId: first } })
  receive({
    type: 'message',
    message: { ...message, id: 'b', timestamp: 1000 },
  })
  expect(
    scope.getState($chats).find((chat) => chat.id === second)?.unread,
  ).toBe(2)
  expect(scope.getState($activeChat)).toMatchObject({
    unread: 0,
    messages: [{ id: 'a' }],
  })
  open(second)
  expect(scope.getState($activeChat)).toMatchObject({
    unread: 0,
    messages: [{ id: 'b' }, { id: 'a' }],
  })
})

it('validates the draft even when a submit bypasses the button', async () => {
  const send = vi.fn(async () => 'sent')
  const { scope, edit } = setup(send)
  for (const text of ['   ', 'x'.repeat(20001)]) {
    edit({ chatId: first, text })
    await allSettled(sendRequested, { scope })
    expect(scope.getState($activeChat)?.draft).toBe(text)
  }
  expect(send).not.toHaveBeenCalled()
  const text = 'x'.repeat(20000)
  edit({ chatId: first, text })
  await allSettled(contactResolved, {
    scope,
    params: { phoneId: first, recipientId: '123@lid' },
  })
  await allSettled(sendRequested, { scope })
  expect(send).toHaveBeenCalledWith('123@lid', text, expect.any(AbortSignal))
})

it('isolates a late response from the next login', async () => {
  const send = vi.fn(async () => 'late')
  const old = setup(send)
  scopeBind(sendRequested, { scope: old.scope })()
  old.controller.abort()
  const next = setup(vi.fn())
  await allSettled(old.scope)
  await allSettled(sendRequested, { scope: old.scope })
  expect(send).toHaveBeenCalledOnce()
  expect(next.scope.getState($activeChat)).toMatchObject({
    draft: 'Привет',
    messages: [],
  })
})

it('keeps the send between an earlier message and a fast reply in the same second', async () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1700000000450)
  try {
    const { scope } = setup(async () => 'question')
    const receive = scopeBind(eventReceived, { scope })
    const incoming = (id: string) =>
      receive({
        type: 'message',
        message: {
          id,
          chatId: first,
          text: id,
          timestamp: 1700000000000,
          direction: 'in',
        },
      })
    incoming('earlier')
    scopeBind(sendRequested, { scope })()
    incoming('reply')
    await allSettled(scope)
    expect(scope.getState($activeChat)?.messages.map((m) => m.id)).toEqual([
      'earlier',
      'question',
      'reply',
    ])
  } finally {
    clock.mockRestore()
  }
})

it('corrects local clock skew on a server echo without losing the delivery status', async () => {
  const { scope } = setup(async () => 'out')
  await allSettled(sendRequested, { scope })
  const receive = scopeBind(eventReceived, { scope })
  receive({ type: 'status', chatId: first, id: 'out', status: 'read' })
  receive({
    type: 'message',
    message: {
      id: 'reply',
      chatId: first,
      direction: 'in',
      text: 'Ответ',
      timestamp: 2000,
    },
  })
  receive({
    type: 'message',
    message: {
      id: 'out',
      chatId: first,
      direction: 'out',
      text: 'Привет',
      status: 'queued',
      timestamp: 1000,
    },
  })
  expect(scope.getState($activeChat)?.messages).toMatchObject([
    { id: 'out', timestamp: 1000, status: 'read' },
    { id: 'reply' },
  ])
})

const lid = '123@lid'

it('keeps both unsent drafts when two addresses resolve to one contact', async () => {
  const { scope, open, edit } = setup(vi.fn())
  open(lid)
  edit({ chatId: lid, text: 'Второй текст' })
  await allSettled(contactResolved, {
    scope,
    params: { phoneId: first, recipientId: lid },
  })
  expect(scope.getState($activeChat)?.draft).toBe('Привет\nВторой текст')
})

it.each([true, false])(
  'preserves unsent text when a LID send finishes after contact resolution (success %s)',
  async (success) => {
    const { scope, open, edit } = setup(async () => {
      if (!success) throw new Error()
      return 'out'
    })
    open(lid)
    edit({ chatId: lid, text: 'Отправляемое' })
    scopeBind(sendRequested, { scope })()
    scopeBind(contactResolved, { scope })({ phoneId: first, recipientId: lid })
    await allSettled(scope)
    const chat = scope.getState($activeChat)
    expect(chat?.draft).toBe(success ? 'Привет' : 'Привет\nОтправляемое')
    expect(chat?.messages).toHaveLength(success ? 1 : 0)
    expect(chat?.id).toBe(first)
  },
)
