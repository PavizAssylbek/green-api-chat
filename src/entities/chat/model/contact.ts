import { emptyChat, updateChat } from './chat'
import {
  mergedUnread,
  mergePendingStatuses,
  mergeContactMessages,
} from './mergeHistory'
import type { Inbox } from './types'

export type Contact = { phoneId: string; recipientId: string }

export function mergeDrafts(first: string, second: string) {
  if (first === second) return first
  return [first, second].filter(Boolean).join('\n')
}

// Only use explicit links from CheckWhatsapp or GetChats.newChatId.
export function mergeAddresses(
  state: Inbox,
  targetId: string,
  sourceId: string,
  recipientId: string,
): Inbox {
  const target =
    state.chats.find((chat) => chat.id === targetId) ?? emptyChat(targetId)
  const source =
    sourceId === targetId
      ? undefined
      : state.chats.find((chat) => chat.id === sourceId)
  const aliases = new Map(state.aliases)
  for (const [alias, id] of aliases) {
    if (id === sourceId) aliases.set(alias, targetId)
  }
  aliases.set(sourceId, targetId)
  aliases.set(recipientId, targetId)
  const earlyStatuses = mergePendingStatuses(
    state.earlyStatuses,
    targetId,
    sourceId,
  )
  const messages = mergeContactMessages(
    targetId,
    [...target.messages, ...(source?.messages ?? [])],
    earlyStatuses,
  )
  const merged = {
    ...target,
    name: target.name ?? source?.name,
    imported: target.imported || source?.imported,
    recipientId,
    // The same incoming message can have arrived under both addresses.
    unread: source ? mergedUnread(target, source) : target.unread,
    messages,
    draft: mergeDrafts(target.draft, source?.draft ?? ''),
    pendingSends: target.pendingSends + (source?.pendingSends ?? 0),
    error: target.error ?? source?.error ?? null,
  }
  const chats = state.chats.filter((chat) => chat !== target && chat !== source)
  return { aliases, earlyStatuses, chats: [merged, ...chats] }
}

export function linkContact(
  state: Inbox,
  { phoneId, recipientId }: Contact,
): Inbox {
  const resolved = state.aliases.get(recipientId) ?? recipientId
  const current = state.chats.find((chat) => chat.id === phoneId)
  if (current?.recipientId && resolved === phoneId)
    return updateChat(state, phoneId, () => ({ unread: 0 }))
  const address = resolved.endsWith('@lid') ? resolved : recipientId
  const linked = mergeAddresses(state, phoneId, address, address)
  return updateChat(linked, phoneId, () => ({ unread: 0 }))
}
