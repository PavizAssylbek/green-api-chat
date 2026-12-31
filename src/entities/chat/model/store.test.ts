import { fork, scopeBind } from 'effector'
import { it, expect } from 'vitest'
import { chatOpened, eventReceived, $activeChat, $chats } from './store'

const first = '123@c.us'
const second = '456@lid'
it('counts repeated delivery only once per chat and sorts by sender time', () => {
  const scope = fork()
  const open = scopeBind(chatOpened, { scope })
  open(first)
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
