import { emptyChat, mergeDeliveryStatus } from './messages'
import type { Inbox, TextMessage } from './types'

export type Contact = { phoneId: string; recipientId: string }

// Only CheckWhatsapp may establish that the phone and LID belong to one person.
export function linkContact(
  state: Inbox,
  { phoneId, recipientId }: Contact,
): Inbox {
  const byPhone = state.chats.find((chat) => chat.id === phoneId)
  const byLid =
    recipientId === phoneId
      ? undefined
      : state.chats.find((chat) => chat.id === recipientId)
  const current = byPhone ?? emptyChat(phoneId)
  const merged = {
    ...current,
    recipientId,
    unread: 0,
    draft: current.draft || byLid?.draft || '',
    sending: current.sending || Boolean(byLid?.sending),
    error: current.error ?? byLid?.error ?? null,
  }
  const aliases = new Map(state.aliases)
  aliases.set(recipientId, phoneId)
  const others = state.chats.filter(
    (chat) => chat !== byPhone && chat !== byLid,
  )
  const earlyStatuses = new Map(state.earlyStatuses)
  // A status can arrive before either history contains the message.
  if (recipientId !== phoneId) {
    const prefix = recipientId + ':'
    for (const [key, status] of state.earlyStatuses) {
      if (!key.startsWith(prefix)) continue
      const target = phoneId + ':' + key.slice(prefix.length)
      earlyStatuses.set(
        target,
        mergeDeliveryStatus(earlyStatuses.get(target), status),
      )
      earlyStatuses.delete(key)
    }
  }

  const messages = new Map<string, TextMessage>()
  for (const message of [...current.messages, ...(byLid?.messages ?? [])]) {
    const key = phoneId + ':' + message.id
    const previous = messages.get(message.id)
    const next = { ...(previous ?? message), chatId: phoneId }
    if (next.direction === 'out') {
      const status = mergeDeliveryStatus(previous?.status, message.status)
      next.status = mergeDeliveryStatus(status, earlyStatuses.get(key))
    }
    messages.set(message.id, next)
    earlyStatuses.delete(key)
  }
  merged.messages = [...messages.values()].sort(
    (a, b) => a.timestamp - b.timestamp,
  )
  return { aliases, earlyStatuses, chats: [merged, ...others] }
}
