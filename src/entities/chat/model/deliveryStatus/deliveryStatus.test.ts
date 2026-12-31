import { it, expect } from 'vitest'
import {
  mergeDeliveryStatus,
  isDeliveryStatus,
  applyMessageStatus,
} from './deliveryStatus'
import type { Inbox } from '../types'

it('never downgrades a confirmed delivery on a late error', () => {
  expect(mergeDeliveryStatus('read', 'failed')).toBe('read')
  expect(mergeDeliveryStatus('suspended', 'delivered')).toBe('delivered')
})
it('rejects unknown statuses including inherited properties', () => {
  expect(isDeliveryStatus('constructor')).toBe(false)
  expect(isDeliveryStatus('queued')).toBe(true)
})
it('keeps different early statuses for messages with the same id in two chats', () => {
  const empty: Inbox = {
    chats: [],
    earlyStatuses: new Map(),
    aliases: new Map(),
  }
  const event = {
    type: 'status',
    id: 'same',
    status: 'sent',
    chatId: 'A',
  } as const
  const state = applyMessageStatus(empty, event)
  const next = applyMessageStatus(state, {
    ...event,
    chatId: 'B',
    status: 'read',
  })
  expect([...next.earlyStatuses.values()]).toEqual(['sent', 'read'])
  expect(state.earlyStatuses.size).toBe(1)
})
