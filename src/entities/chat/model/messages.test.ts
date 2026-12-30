import { expect, it } from 'vitest'
import { applyChatEvent } from './messages'
import type { Inbox } from './types'

const empty: Inbox = { chats: [], earlyStatuses: new Map(), aliases: new Map() }

const add = (
  state: Inbox,
  chatId: string,
  id: string,
  timestamp: number,
  direction: 'in' | 'out' = 'in',
) =>
  applyChatEvent(
    state,
    {
      type: 'message',
      message: {
        chatId,
        id,
        timestamp,
        text: id,
        ...(direction === 'out'
          ? { direction, status: 'queued' as const }
          : { direction }),
      },
    },
    null,
  )

it('keeps a fast reply after the local message in the same second', () => {
  const a = add(empty, 'A', 'sent', 1700000000470, 'out')
  const b = add(a, 'A', 'reply', 1700000000000)
  expect(b.chats[0]?.messages.map((m) => m.id)).toEqual(['sent', 'reply'])
})

it('does not promote a conversation when an older notification arrives', () => {
  const a = add(add(empty, 'A', 'a', 10000), 'B', 'b', 20000)
  const b = add(a, 'A', 'late', 5000)
  expect(b.chats.map((c) => c.id)).toEqual(['B', 'A'])
})

it('evicts the oldest early status and consumes a matching one', () => {
  let state = empty
  for (let id = 0; id <= 500; id++)
    state = applyChatEvent(
      state,
      { type: 'status', chatId: 'A', id: String(id), status: 'read' },
      null,
    )
  expect(state.earlyStatuses.size).toBe(500)
  state = add(add(state, 'A', '0', 1000, 'out'), 'A', '500', 2000, 'out')
  expect(state.chats[0]?.messages.map((m) => m.status)).toEqual([
    'queued',
    'read',
  ])
  expect(state.earlyStatuses.size).toBe(499)
})
