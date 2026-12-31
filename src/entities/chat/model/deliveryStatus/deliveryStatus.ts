import { updateChat } from '../chat'
import type { DeliveryStatus, Inbox, StatusChange } from '../types'
// A late rejection cannot undo a confirmed delivery.
const priority: Record<DeliveryStatus, number> = {
  queued: 0,
  sent: 1,
  suspended: 2,
  failed: 3,
  noAccount: 4,
  delivered: 5,
  read: 6,
}

export function isDeliveryStatus(value: unknown): value is DeliveryStatus {
  return typeof value === 'string' && Object.hasOwn(priority, value)
}

const EARLY_STATUS_LIMIT = 500

export function statusKey(chatId: string, id: string) {
  return chatId + ':' + id
}

export function mergeDeliveryStatus(
  current: DeliveryStatus = 'queued',
  incoming: DeliveryStatus = 'queued',
) {
  return priority[incoming] > priority[current] ? incoming : current
}

export function applyMessageStatus(state: Inbox, event: StatusChange): Inbox {
  const chat = state.chats.find((item) => item.id === event.chatId)
  const message = chat?.messages.find((item) => item.id === event.id)
  if (!chat || !message) {
    const key = statusKey(event.chatId, event.id)
    const earlyStatuses = new Map(state.earlyStatuses)
    earlyStatuses.set(
      key,
      mergeDeliveryStatus(earlyStatuses.get(key), event.status),
    )
    if (earlyStatuses.size > EARLY_STATUS_LIMIT) {
      const oldest = earlyStatuses.keys().next().value
      if (oldest) earlyStatuses.delete(oldest)
    }
    return { ...state, earlyStatuses }
  }
  const status = mergeDeliveryStatus(message.status, event.status)
  if (message.direction === 'in' || status === message.status) return state
  return updateChat(state, chat.id, () => ({
    messages: chat.messages.map((item) =>
      item === message ? { ...message, status } : item,
    ),
  }))
}
