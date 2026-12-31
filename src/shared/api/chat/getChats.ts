import { ApiError } from '../errors/errors'
import type { RecentChat } from '../types'
import { isNonEmptyString, isPrivateChat, isRecord } from '../validation'

export function parseChats(data: unknown, count: number): RecentChat[] {
  if (!Array.isArray(data))
    throw new ApiError('Не удалось прочитать список чатов.')
  const chats: RecentChat[] = []
  for (const entry of data.slice(0, count)) {
    if (!isRecord(entry) || entry.type !== 'user') continue
    const { id, name, newChatId } = entry
    const address =
      typeof id === 'string' && /^\d+$/.test(id) ? id + '@c.us' : id
    if (!isPrivateChat(address)) continue
    const chat: RecentChat = { id: address }
    if (isNonEmptyString(name)) chat.name = name.trim()
    if (
      isPrivateChat(newChatId) &&
      newChatId.endsWith('@lid') &&
      newChatId !== address
    )
      chat.newChatId = newChatId
    chats.push(chat)
  }
  return chats
}
