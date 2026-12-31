import { isDeliveryStatus, type Chat, type Inbox } from '@/entities/chat'
import { isPrivateChat, type Credentials } from '@/shared/api'

export type SavedSession = {
  credentials: Credentials
  activeId: string | null
  inbox: Inbox
}

function validChat(chat: Chat) {
  return (
    isPrivateChat(chat.id) &&
    (chat.recipientId === undefined || isPrivateChat(chat.recipientId)) &&
    (chat.imported === undefined || typeof chat.imported === 'boolean') &&
    (chat.name === undefined || typeof chat.name === 'string') &&
    typeof chat.draft === 'string' &&
    Number.isSafeInteger(chat.unread) &&
    chat.unread >= 0 &&
    Array.isArray(chat.messages) &&
    chat.messages.every(
      (message) =>
        message.chatId === chat.id &&
        typeof message.id === 'string' &&
        typeof message.text === 'string' &&
        Number.isFinite(message.timestamp) &&
        Math.abs(message.timestamp) <= 8.64e15 &&
        (message.direction === 'in'
          ? message.status === undefined
          : message.direction === 'out' && isDeliveryStatus(message.status)),
    )
  )
}

export function parseSnapshot(raw: string): SavedSession {
  const { credentials, activeId, chats, aliases, earlyStatuses } =
    JSON.parse(raw)

  if (
    !credentials ||
    typeof credentials.idInstance !== 'string' ||
    typeof credentials.apiTokenInstance !== 'string' ||
    typeof credentials.apiUrl !== 'string'
  )
    throw new Error('Invalid session')
  const inbox: Inbox = {
    chats,
    aliases: new Map(aliases),
    earlyStatuses: new Map(earlyStatuses),
  }
  if (!Array.isArray(chats) || !chats.every(validChat))
    throw new Error('Invalid chats')
  const chatIds = new Set(inbox.chats.map((chat) => chat.id))
  if (
    chatIds.size !== inbox.chats.length ||
    (activeId !== null && !chatIds.has(activeId)) ||
    [...inbox.aliases].some(
      ([from, to]) =>
        !isPrivateChat(from) ||
        !chatIds.has(to) ||
        (from !== to && chatIds.has(from)),
    ) ||
    [...inbox.earlyStatuses].some(
      ([key, status]) => typeof key !== 'string' || !isDeliveryStatus(status),
    )
  )
    throw new Error('Invalid chat history')
  for (const chat of inbox.chats) {
    // A reload cannot tell whether a pending send reached WhatsApp.
    chat.error = chat.pendingSends
      ? 'Отправка прервана. Перед повтором проверьте доставку.'
      : null
    chat.pendingSends = 0
  }
  return { credentials, activeId, inbox }
}
