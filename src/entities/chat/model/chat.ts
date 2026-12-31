import type { Chat, Inbox } from './types'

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
