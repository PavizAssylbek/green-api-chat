import { mergeDeliveryStatus, statusKey } from './deliveryStatus/deliveryStatus'
import type { Chat, DeliveryStatus, Inbox, TextMessage } from './types'

export function mergePendingStatuses(
  statuses: Inbox['earlyStatuses'],
  targetId: string,
  sourceId: string,
) {
  const merged = new Map(statuses)
  if (targetId === sourceId) return merged

  const prefix = statusKey(sourceId, '')
  for (const [key, status] of statuses) {
    if (!key.startsWith(prefix)) continue
    const targetKey = statusKey(targetId, key.slice(prefix.length))
    merged.set(targetKey, mergeDeliveryStatus(merged.get(targetKey), status))
    merged.delete(key)
  }
  return merged
}

// Consume matching statuses from the new map, leaving the previous inbox intact.
export function mergeContactMessages(
  targetId: string,
  history: TextMessage[],
  pending: Map<string, DeliveryStatus>,
) {
  const messages = new Map<string, TextMessage>()
  for (const message of history) {
    const key = statusKey(targetId, message.id)
    const previous = messages.get(message.id)
    const merged = { ...(previous ?? message), chatId: targetId }
    if (merged.direction === 'out') {
      const status = mergeDeliveryStatus(merged.status, message.status)
      merged.status = mergeDeliveryStatus(status, pending.get(key))
    }
    messages.set(message.id, merged)
    pending.delete(key)
  }
  return [...messages.values()].sort((a, b) => a.timestamp - b.timestamp)
}

export function mergedUnread(first: Chat, second: Chat) {
  if (!first.unread || !second.unread) return first.unread + second.unread
  const ids = new Set<string>()
  for (const chat of [first, second]) {
    const incoming = chat.messages.filter(
      (message) => message.direction === 'in',
    )
    for (const message of incoming.slice(-chat.unread)) ids.add(message.id)
  }
  return ids.size
}
