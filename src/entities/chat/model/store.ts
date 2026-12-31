import { combine, createEvent, createStore, sample } from 'effector'
import type { RecentChat } from '@/shared/api'
import { mergeChats } from './mergeChats'
import { linkContact, mergeDrafts, type Contact } from './contact'
import { applyChatEvent } from './messages'
import { emptyChat, updateChat } from './chat'
import type { Inbox, ChatEvent } from './types'

export const recentChatsReceived = createEvent<RecentChat[]>()
export const contactResolved = createEvent<Contact>()
export const chatOpened = createEvent<string>()
export const chatClosed = createEvent()
export const eventReceived = createEvent<ChatEvent>()
export const draftChanged = createEvent<{ chatId: string; text: string }>()
export const sendingStarted = createEvent<string>()
export const sendingFinished = createEvent<{
  chatId: string
  failure?: { draft: string; reason: string }
}>()

export const $activeChatId = createStore<string | null>(null)
  .on(chatOpened, (_, id) => id)
  .on(contactResolved, (_, contact) => contact.phoneId)
  .reset(chatClosed)

export const $inbox = createStore<Inbox>({
  chats: [],
  earlyStatuses: new Map(),
  aliases: new Map(),
})
  .on(contactResolved, linkContact)
  .on(chatOpened, (state, id) => {
    if (state.chats.some((chat) => chat.id === id))
      return updateChat(state, id, () => ({ unread: 0 }))
    return { ...state, chats: [emptyChat(id), ...state.chats] }
  })
  .on(draftChanged, (state, { chatId, text }) =>
    updateChat(state, chatId, () => ({ draft: text, error: null })),
  )
  .on(sendingStarted, (state, chatId) =>
    updateChat(state, chatId, (chat) => ({
      pendingSends: chat.pendingSends + 1,
      draft: '',
      error: null,
    })),
  )
  .on(sendingFinished, (state, { chatId, failure }) =>
    updateChat(state, chatId, (chat) => ({
      pendingSends: chat.pendingSends - 1,
      draft: failure ? mergeDrafts(chat.draft, failure.draft) : chat.draft,
      error: failure?.reason ?? chat.error,
    })),
  )

const chatsMerged = sample({
  clock: recentChatsReceived,
  source: { inbox: $inbox, activeId: $activeChatId },
  fn: ({ inbox, activeId }, recent) => {
    const merged = mergeChats(inbox, recent)
    return {
      inbox: activeId
        ? updateChat(merged, activeId, () => ({ unread: 0 }))
        : merged,
      activeId: activeId ? (merged.aliases.get(activeId) ?? activeId) : null,
    }
  },
})
$inbox.on(chatsMerged, (_, result) => result.inbox)
$activeChatId.on(chatsMerged, (_, result) => result.activeId)

sample({
  clock: eventReceived,
  source: { inbox: $inbox, activeId: $activeChatId },
  fn: ({ inbox, activeId }, event) => applyChatEvent(inbox, event, activeId),
  target: $inbox,
})

export const $chats = $inbox.map((inbox) => inbox.chats)
export const $activeChat = combine(
  $chats,
  $activeChatId,
  (chats, id) => chats.find((chat) => chat.id === id) ?? null,
)
