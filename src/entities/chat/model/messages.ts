import type { ChatEvent, TextMessage, DeliveryStatus } from '@/shared/api'

export type Chat = {
  id: string
  messages: TextMessage[]
  draft: string
  sending: boolean
  error: string | null
  unread: number
}

export function emptyChat(id: string): Chat {
  return { id, messages: [], draft: '', sending: false, error: null, unread: 0 }
}

export type Inbox = {
  chats: Chat[]
  earlyStatuses: Map<string, DeliveryStatus>
}

// A confirmed delivery overrides a failure, even if notifications arrive out of order.
const priority: Record<DeliveryStatus, number> = {
  queued: 0,
  sent: 1,
  failed: 2,
  delivered: 3,
  read: 4,
}

function latestStatus(
  current: DeliveryStatus = 'queued',
  incoming: DeliveryStatus = 'queued',
) {
  return priority[incoming] > priority[current] ? incoming : current
}

export function updateChat(
  state: Inbox,
  id: string,
  patch: Partial<Omit<Chat, 'id'>>,
): Inbox {
  return {
    ...state,
    chats: state.chats.map((chat) =>
      chat.id === id ? { ...chat, ...patch } : chat,
    ),
  }
}

function applyStatus(
  state: Inbox,
  event: Extract<ChatEvent, { type: 'status' }>,
): Inbox {
  const chat = state.chats.find((chat) => chat.id === event.chatId)
  const message = chat?.messages.find((message) => message.id === event.id)
  if (!chat || !message) {
    // The webhook can beat SendMessage. Bound the cache for messages sent outside this session.
    const key = event.chatId + ':' + event.id
    const earlyStatuses = new Map(state.earlyStatuses)
    earlyStatuses.set(key, latestStatus(earlyStatuses.get(key), event.status))
    if (earlyStatuses.size > 500) {
      const oldest = earlyStatuses.keys().next().value
      if (oldest) earlyStatuses.delete(oldest)
    }
    return { ...state, earlyStatuses }
  }
  const status = latestStatus(message.status, event.status)
  if (message.direction === 'in' || status === message.status) return state
  return updateChat(state, chat.id, {
    messages: chat.messages.map((item) =>
      item === message ? { ...item, status } : item,
    ),
  })
}

export function applyEvent(
  state: Inbox,
  event: ChatEvent,
  activeId: string | null,
): Inbox {
  if (event.type === 'status') return applyStatus(state, event)
  const { message } = event
  const { chatId, id } = message
  const chat =
    state.chats.find((item) => item.id === chatId) ?? emptyChat(chatId)
  if (chat.messages.some((item) => item.id === id)) return state

  const key = chatId + ':' + id
  const earlyStatus = state.earlyStatuses.get(key)
  const earlyStatuses = earlyStatus
    ? new Map(state.earlyStatuses)
    : state.earlyStatuses
  if (earlyStatus) earlyStatuses.delete(key)
  const next =
    message.direction === 'out'
      ? { ...message, status: latestStatus(message.status, earlyStatus) }
      : message
  const messages = [...chat.messages, next]
  if (message.timestamp < (chat.messages.at(-1)?.timestamp ?? 0)) {
    messages.sort((a, b) => a.timestamp - b.timestamp)
  }

  const isUnread = message.direction === 'in' && activeId !== chatId
  const unread = isUnread ? chat.unread + 1 : chat.unread
  const updated = { ...chat, messages, unread }
  return {
    earlyStatuses,
    chats: [updated, ...state.chats.filter((item) => item.id !== chatId)],
  }
}
