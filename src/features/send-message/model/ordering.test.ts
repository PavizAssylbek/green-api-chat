import { allSettled, scopeBind } from 'effector'
import { expect, it, vi } from 'vitest'
import { $activeChat, eventReceived } from '@/entities/chat'
import { sendRequested } from './store'
import { setup, first } from './sendFixture'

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
