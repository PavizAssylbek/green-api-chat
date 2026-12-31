import { emptyChat } from './chat'
import {
  applyMessageStatus,
  mergeDeliveryStatus,
  statusKey,
} from './deliveryStatus/deliveryStatus'
import type {
  Chat,
  ChatEvent,
  DeliveryStatus,
  Inbox,
  MessageEvent,
} from './types'

function lastMessageTime(chat: Chat) {
  return chat.messages.at(-1)?.timestamp ?? 0
}

function placeChat(chats: Chat[], updated: Chat) {
  const remaining = chats.filter((chat) => chat.id !== updated.id)
  const index = remaining.findIndex(
    (chat) => lastMessageTime(chat) <= lastMessageTime(updated),
  )
  remaining.splice(index < 0 ? remaining.length : index, 0, updated)
  return remaining
}

function mergeHistory(
  chat: Chat,
  event: MessageEvent,
  pending?: DeliveryStatus,
) {
  const { message, insertAt } = event
  const index = chat.messages.findIndex((item) => item.id === message.id)
  const previous = chat.messages[index]
  const timestamp = Math.floor(message.timestamp / 1000) * 1000
  if (previous && (previous.direction === 'in' || message.direction === 'in'))
    return chat.messages
  if (previous && insertAt === undefined && previous.timestamp === timestamp)
    return chat.messages

  // A webhook carries server time, even if it arrived before SendMessage returned.
  const next =
    previous && insertAt !== undefined
      ? { ...previous }
      : { ...message, chatId: chat.id, timestamp }
  if (next.direction === 'out') {
    next.status = mergeDeliveryStatus(next.status, previous?.status ?? pending)
  }

  // Insert at the position captured before sending. Stable sort keeps ties in that order.
  const messages = [...chat.messages]
  if (previous) messages.splice(index, 1)
  const position = insertAt ?? (previous ? index : messages.length)
  messages.splice(position, 0, next)
  if (
    previous ||
    position < messages.length - 1 ||
    next.timestamp < lastMessageTime(chat)
  )
    messages.sort((a, b) => a.timestamp - b.timestamp)

  return messages
}

export function applyChatEvent(
  state: Inbox,
  event: ChatEvent,
  activeId: string | null,
): Inbox {
  const address = event.type === 'status' ? event.chatId : event.message.chatId
  const chatId = state.aliases.get(address) ?? address
  if (event.type === 'status')
    return applyMessageStatus(state, { ...event, chatId })

  const chat =
    state.chats.find((item) => item.id === chatId) ?? emptyChat(chatId)
  const key = statusKey(chatId, event.message.id)
  const pending = state.earlyStatuses.get(key)
  const messages = mergeHistory(chat, event, pending)
  if (messages === chat.messages) return state

  let earlyStatuses = state.earlyStatuses
  if (pending) {
    earlyStatuses = new Map(earlyStatuses)
    earlyStatuses.delete(key)
  }

  const unread =
    event.message.direction === 'in' && activeId !== chatId
      ? chat.unread + 1
      : chat.unread
  const updated = { ...chat, messages, unread }
  const chats =
    messages.at(-1) === chat.messages.at(-1)
      ? state.chats.map((item) => (item === chat ? updated : item))
      : placeChat(state.chats, updated)
  return { ...state, earlyStatuses, chats }
}
