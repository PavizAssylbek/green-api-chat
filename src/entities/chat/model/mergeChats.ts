import type { RecentChat } from '@/shared/api'
import { emptyChat } from './chat'
import { mergeAddresses } from './contact'
import type { Inbox } from './types'

function migrateAddress(state: Inbox, id: string, newChatId: string) {
  const previous = state.aliases.get(id) ?? id
  const next = state.aliases.get(newChatId) ?? newChatId
  if (previous === next) return state
  // Keep verified phone keys stable. Never join two distinct phone numbers.
  if (previous.endsWith('@c.us')) {
    if (next.endsWith('@c.us')) return state
    return mergeAddresses(state, previous, next, next)
  }
  const address =
    state.chats.find((chat) => chat.id === next)?.recipientId ?? next
  return mergeAddresses(state, next, previous, address)
}

export function mergeChats(inbox: Inbox, recent: RecentChat[]): Inbox {
  let state = inbox
  for (const { id, newChatId } of recent) {
    if (newChatId) state = migrateAddress(state, id, newChatId)
  }
  const resolve = (id: string) => state.aliases.get(id) ?? id
  // Local activity, including notifications received during the request, stays first.
  const order = new Set(inbox.chats.map((chat) => resolve(chat.id)))
  const chats = new Map(state.chats.map((chat) => [chat.id, chat]))
  for (const item of recent) {
    const id = resolve(item.id)
    order.add(id)
    const chat = chats.get(id) ?? emptyChat(id)
    chats.set(id, { ...chat, name: item.name ?? chat.name, imported: true })
  }
  return { ...state, chats: Array.from(order, (id) => chats.get(id)!) }
}
