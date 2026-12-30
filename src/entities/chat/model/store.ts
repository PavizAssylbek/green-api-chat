import { combine, createEvent, createStore, sample } from 'effector'
import { linkContact, type Contact } from './contact'
import { applyChatEvent, emptyChat, updateChat } from './messages'
import type { Inbox, ChatEvent } from './types'

export const contactResolved = createEvent<Contact>()
export const chatOpened = createEvent<string>()
export const chatClosed = createEvent()
export const eventReceived = createEvent<ChatEvent>()
export const draftChanged = createEvent<{ chatId: string; text: string }>()
export const sendingStarted = createEvent<string>()
export const sendingFailed = createEvent<{ chatId: string; reason: string }>()
export const sendingSucceeded = createEvent<string>()

export const $activeChatId = createStore<string | null>(null)
  .on(chatOpened, (_, id) => id)
  .on(contactResolved, (_, contact) => contact.phoneId)
  .reset(chatClosed)

const $inbox = createStore<Inbox>({
  chats: [],
  earlyStatuses: new Map(),
  aliases: new Map(),
})
  .on(contactResolved, linkContact)
  .on(chatOpened, (state, id) => {
    if (state.chats.some((chat) => chat.id === id))
      return updateChat(state, id, { unread: 0 })
    return { ...state, chats: [emptyChat(id), ...state.chats] }
  })
  .on(draftChanged, (state, { chatId, text }) =>
    updateChat(state, chatId, { draft: text, error: null }),
  )
  .on(sendingStarted, (state, chatId) =>
    updateChat(state, chatId, { sending: true, error: null }),
  )
  .on(sendingSucceeded, (state, chatId) =>
    updateChat(state, chatId, { sending: false, draft: '' }),
  )
  .on(sendingFailed, (state, { chatId, reason }) =>
    updateChat(state, chatId, { sending: false, error: reason }),
  )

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
