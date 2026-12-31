import { fork, scopeBind } from 'effector'
import { expect, it } from 'vitest'
import { linkContact } from './contact'
import { mergeChats } from './mergeChats'
import { applyChatEvent } from './messages'
import {
  $activeChat,
  $inbox,
  chatOpened,
  draftChanged,
  recentChatsReceived,
} from './store'

const phone = '123@c.us'
const old = '11@lid'
const next = '22@lid'
const empty = $inbox.defaultState
const migration = { id: old, newChatId: next, name: 'Мира' }

it('preserves order, drops duplicates and never links by name alone', () => {
  const items = [
    { id: phone, name: 'Мира' },
    { id: old, name: 'Мира' },
    { id: phone },
  ]
  const state = mergeChats(empty, items)
  expect(state.chats.map((chat) => chat.id)).toEqual([phone, old])
  expect(state.chats[0]?.name).toBe('Мира')
  expect(mergeChats(state, items)).toEqual(state)
  expect(mergeChats(state, [])).toEqual(state)
})

it('keeps a selected draft and forwards an early status after a LID change', () => {
  const scope = fork()
  scopeBind(chatOpened, { scope })(old)
  scopeBind(draftChanged, { scope })({ chatId: old, text: 'Черновик' })
  scopeBind(recentChatsReceived, { scope })([migration, { id: next }])
  expect(scope.getState($activeChat)).toMatchObject({
    id: next,
    draft: 'Черновик',
    name: 'Мира',
  })
  const inbox = scope.getState($inbox)
  expect(inbox.chats).toHaveLength(1)
  expect(inbox.aliases.get(old)).toBe(next)
  const status = applyChatEvent(
    inbox,
    { type: 'status', chatId: old, id: 'x', status: 'read' },
    null,
  )
  expect([...status.earlyStatuses.keys()]).toEqual([next + ':x'])
})

it('uses the newest LID while retaining the verified phone and both aliases', () => {
  const linked = linkContact(empty, { phoneId: phone, recipientId: old })
  const result = mergeChats(linked, [migration, { id: next }, { id: phone }])
  expect(result.chats).toMatchObject([
    { id: phone, recipientId: next, name: 'Мира' },
  ])
  expect(result.aliases.get(old)).toBe(phone)
  expect(result.aliases.get(next)).toBe(phone)
  expect(linked.aliases.has(next)).toBe(false)
})

it('keeps imported names when CheckWhatsapp later returns an older LID', () => {
  const result = linkContact(mergeChats(empty, [migration]), {
    phoneId: phone,
    recipientId: old,
  })
  expect(result.chats).toMatchObject([
    { id: phone, recipientId: next, name: 'Мира' },
  ])
  expect(result.aliases.get(old)).toBe(phone)
})

it('resolves an explicit phone to LID relationship in either list order', () => {
  const user = { id: phone, newChatId: next }
  for (const items of [
    [user, migration],
    [migration, user],
  ]) {
    const result = mergeChats(empty, items)
    expect(result.chats).toMatchObject([
      { id: phone, recipientId: next, name: 'Мира' },
    ])
    expect(result.aliases.get(old)).toBe(phone)
  }
})
