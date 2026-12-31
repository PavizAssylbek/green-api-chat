import { allSettled, fork, scopeBind } from 'effector'
import { expect, it, vi } from 'vitest'
import {
  $chats,
  chatOpened,
  draftChanged,
  eventReceived,
} from '@/entities/chat'
import type { Session } from '@/entities/session'
import { $loadingChats, $chatLoadFailed, messengerStarted } from './recentChats'

const id = '123@lid'
function setup() {
  const scope = fork()
  const controller = new AbortController()
  const getChats = vi.fn(async () => [{ id, name: 'Анна' }])
  const session: Session = {
    signal: controller.signal,
    disconnect: () => controller.abort(),
    api: {
      getChats,
      checkInstance: vi.fn(),
      checkWhatsapp: vi.fn(),
      sendMessage: vi.fn(),
      receiveNotification: vi.fn(),
      deleteNotification: vi.fn(),
    },
  }
  scopeBind(messengerStarted, { scope })(session)
  return { scope, session, getChats }
}

it('merges a late response into live state without replacing user input', async () => {
  const { scope, getChats, session } = setup()
  expect(scope.getState($loadingChats)).toBe(true)
  scopeBind(chatOpened, { scope })(id)
  scopeBind(draftChanged, { scope })({ chatId: id, text: 'Ответ' })
  scopeBind(eventReceived, { scope })({
    type: 'message',
    message: {
      id: 'msg',
      chatId: id,
      text: 'Привет',
      timestamp: 1000,
      direction: 'in',
    },
  })
  await allSettled(scope)
  expect(getChats).toHaveBeenCalledExactlyOnceWith(20, session.signal)
  expect(scope.getState($loadingChats)).toBe(false)
  expect(scope.getState($chats)).toMatchObject([
    { name: 'Анна', draft: 'Ответ', messages: [{ text: 'Привет' }] },
  ])
})

it('discards a successful response after logout even if the transport ignored abort', async () => {
  const first = setup()
  first.session.disconnect()
  const second = setup()
  await Promise.all([allSettled(first.scope), allSettled(second.scope)])
  expect(first.scope.getState($chats)).toEqual([])
  expect(first.scope.getState($chatLoadFailed)).toBe(false)
  expect(second.scope.getState($chats)).toHaveLength(1)
})
