import { expect, it } from 'vitest'
import { mergeChats } from './mergeChats'
import { applyChatEvent } from './messages'
import { $inbox } from './store'

const oldId = '123@lid'
const newId = '456@lid'
const latest = '789@lid'

it('counts a duplicate incoming message under two LIDs only once', () => {
  let state = $inbox.defaultState
  for (const chatId of [oldId, newId]) {
    state = applyChatEvent(
      state,
      {
        type: 'message',
        message: {
          direction: 'in',
          chatId,
          id: 'same',
          timestamp: 1000,
          text: 'Привет',
        },
      },
      null,
    )
  }
  const merged = mergeChats(state, [{ id: oldId, newChatId: newId }])
  expect(merged.chats).toMatchObject([
    { id: newId, unread: 1, messages: [{ id: 'same' }] },
  ])
})

it('does not revert to a retired LID when a stale mapping arrives', () => {
  const phone = '123@c.us'
  const original = mergeChats($inbox.defaultState, [
    { id: phone, newChatId: oldId },
  ])
  const migrated = mergeChats(original, [
    { id: oldId, newChatId: newId },
    { id: newId, newChatId: latest },
  ])
  const refreshed = mergeChats(migrated, [{ id: oldId, newChatId: newId }])
  expect(refreshed.chats).toMatchObject([{ id: phone, recipientId: latest }])
})

it('uses the latest address even when migrations arrive in reverse order', () => {
  const migrated = mergeChats($inbox.defaultState, [
    { id: newId, newChatId: latest },
    { id: oldId, newChatId: newId },
  ])
  expect(migrated.chats).toMatchObject([{ id: latest, recipientId: latest }])
})
