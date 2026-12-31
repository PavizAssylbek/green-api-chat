import { allSettled, fork, scopeBind } from 'effector'
import { expect, it, vi } from 'vitest'
import { $activeChat, $chats, contactResolved } from '@/entities/chat'
import { sendRequested } from './store'
import { setup, first, second } from './sendFixture'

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
