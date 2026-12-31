import { createEffect, createEvent, createStore, sample } from 'effector'
import { recentChatsReceived } from '@/entities/chat'
import type { Session } from '@/entities/session'

export const RECENT_CHATS_LIMIT = 20
export const messengerStarted = createEvent<Session>()

const loadChatsFx = createEffect(async ({ api, signal }: Session) => {
  const chats = await api.getChats(RECENT_CHATS_LIMIT, signal)
  signal.throwIfAborted()
  return chats
})

export const $loadingChats = loadChatsFx.pending
export const $chatLoadFailed = createStore(false)
  .on(loadChatsFx.fail, (_, { params }) => !params.signal.aborted)
  .reset(messengerStarted)

sample({ clock: messengerStarted, target: loadChatsFx })
sample({ clock: loadChatsFx.doneData, target: recentChatsReceived })
