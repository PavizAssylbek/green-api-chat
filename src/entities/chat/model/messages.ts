import type {
  Chat,
  ChatEvent,
  DeliveryStatus,
  Inbox,
  StatusChange,
  MessageEvent,
} from './types'

export function emptyChat(id: string): Chat {
  return {
    id,
    messages: [],
    draft: '',
    pendingSends: 0,
    error: null,
    unread: 0,
  }
}

export function updateChat(
  state: Inbox,
  id: string,
  change: (chat: Chat) => Partial<Omit<Chat, 'id'>>,
): Inbox {
  const resolvedChatId = state.aliases.get(id) ?? id
  return {
    ...state,
    chats: state.chats.map((chat) =>
      chat.id === resolvedChatId ? { ...chat, ...change(chat) } : chat,
    ),
  }
}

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

function applyMessageStatus(state: Inbox, event: StatusChange): Inbox {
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
