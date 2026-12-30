import type {
  Chat,
  ChatEvent,
  DeliveryStatus,
  Inbox,
  StatusChange,
  TextMessage,
} from './types'

export function emptyChat(id: string): Chat {
  return { id, messages: [], draft: '', sending: false, error: null, unread: 0 }
}

export function updateChat(
  state: Inbox,
  id: string,
  patch: Partial<Omit<Chat, 'id'>>,
): Inbox {
  const target = state.aliases.get(id) ?? id
  return {
    ...state,
    chats: state.chats.map((chat) =>
      chat.id === target ? { ...chat, ...patch } : chat,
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
const earlyStatusLimit = 500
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
    const key = event.chatId + ':' + event.id
    const earlyStatuses = new Map(state.earlyStatuses)
    earlyStatuses.set(
      key,
      mergeDeliveryStatus(earlyStatuses.get(key), event.status),
    )
    if (earlyStatuses.size > earlyStatusLimit) {
      const oldest = earlyStatuses.keys().next().value
      if (oldest) earlyStatuses.delete(oldest)
    }
    return { ...state, earlyStatuses }
  }
  const status = mergeDeliveryStatus(message.status, event.status)
  if (message.direction === 'in' || status === message.status) return state
  return updateChat(state, chat.id, {
    messages: chat.messages.map((item) =>
      item === message ? { ...item, status } : item,
    ),
  })
}

function activity(chat: Chat) {
  return chat.messages.at(-1)?.timestamp ?? 0
}

function insertMessage(
  state: Inbox,
  message: TextMessage,
  activeId: string | null,
): Inbox {
  const { chatId, id } = message
  const chat =
    state.chats.find((item) => item.id === chatId) ?? emptyChat(chatId)
  if (chat.messages.some((item) => item.id === id)) return state
  const key = chatId + ':' + id
  let earlyStatuses = state.earlyStatuses
  const earlyStatus = earlyStatuses.get(key)
  if (earlyStatus) {
    earlyStatuses = new Map(earlyStatuses)
    earlyStatuses.delete(key)
  }
  // Webhooks have second precision. Preserve insertion order within each second.
  const next = {
    ...message,
    timestamp: Math.floor(message.timestamp / 1000) * 1000,
  }
  if (next.direction === 'out')
    next.status = mergeDeliveryStatus(next.status, earlyStatus)
  const messages = [...chat.messages, next]
  if (next.timestamp < activity(chat))
    messages.sort((a, b) => a.timestamp - b.timestamp)
  const unread =
    message.direction === 'in' && activeId !== chatId
      ? chat.unread + 1
      : chat.unread
  const updated = { ...chat, messages, unread }
  if (next.timestamp < activity(chat))
    return { ...updateChat(state, chatId, updated), earlyStatuses }
  const chats = state.chats.filter((item) => item.id !== chatId)
  const index = chats.findIndex((other) => activity(other) <= activity(updated))
  chats.splice(index < 0 ? chats.length : index, 0, updated)
  return { ...state, earlyStatuses, chats }
}

export function applyChatEvent(
  state: Inbox,
  event: ChatEvent,
  activeId: string | null,
): Inbox {
  if (event.type === 'status') {
    const chatId = state.aliases.get(event.chatId) ?? event.chatId
    return applyMessageStatus(state, { ...event, chatId })
  }
  const { message } = event
  const chatId = state.aliases.get(message.chatId) ?? message.chatId
  return insertMessage(state, { ...message, chatId }, activeId)
}
