import {
  emptyChat,
  mergeDeliveryStatus,
  statusKey,
  updateChat,
} from './messages'
import type { DeliveryStatus, Inbox, TextMessage } from './types'

export type Contact = { phoneId: string; recipientId: string }

export function mergeDrafts(first: string, second: string) {
  if (first === second) return first
  return [first, second].filter(Boolean).join('\n')
}

function mergePendingStatuses(
  statuses: Inbox['earlyStatuses'],
  { phoneId, recipientId }: Contact,
) {
  const merged = new Map(statuses)
  if (phoneId === recipientId) return merged

  const prefix = statusKey(recipientId, '')
  for (const [key, status] of statuses) {
    if (!key.startsWith(prefix)) continue
    const phoneKey = statusKey(phoneId, key.slice(prefix.length))
    merged.set(phoneKey, mergeDeliveryStatus(merged.get(phoneKey), status))
    merged.delete(key)
  }
  return merged
}

// Consume matching statuses from the new map, leaving the previous inbox intact.
function mergeContactMessages(
  phoneId: string,
  history: TextMessage[],
  pending: Map<string, DeliveryStatus>,
) {
  const messages = new Map<string, TextMessage>()
  for (const message of history) {
    const key = statusKey(phoneId, message.id)
    const previous = messages.get(message.id)
    const merged = { ...(previous ?? message), chatId: phoneId }
    if (merged.direction === 'out') {
      const status = mergeDeliveryStatus(merged.status, message.status)
      merged.status = mergeDeliveryStatus(status, pending.get(key))
    }
    messages.set(message.id, merged)
    pending.delete(key)
  }
  return [...messages.values()].sort((a, b) => a.timestamp - b.timestamp)
}

// Only CheckWhatsapp may establish that the phone and LID belong to one person.
export function linkContact(state: Inbox, contact: Contact): Inbox {
  const { phoneId, recipientId } = contact
  const phone =
    state.chats.find((chat) => chat.id === phoneId) ?? emptyChat(phoneId)
  if (phone.recipientId === recipientId)
    return updateChat(state, phoneId, () => ({ unread: 0 }))

  const lid =
    recipientId === phoneId
      ? undefined
      : state.chats.find((chat) => chat.id === recipientId)
  const aliases = new Map(state.aliases).set(recipientId, phoneId)
  const earlyStatuses = mergePendingStatuses(state.earlyStatuses, contact)
  const merged = {
    ...phone,
    recipientId,
    unread: 0,
    messages: mergeContactMessages(
      phoneId,
      [...phone.messages, ...(lid?.messages ?? [])],
      earlyStatuses,
    ),
    draft: mergeDrafts(phone.draft, lid?.draft ?? ''),
    pendingSends: phone.pendingSends + (lid?.pendingSends ?? 0),
    error: phone.error ?? lid?.error ?? null,
  }
  const remaining = state.chats.filter((chat) => chat !== phone && chat !== lid)
  return { aliases, earlyStatuses, chats: [merged, ...remaining] }
}
