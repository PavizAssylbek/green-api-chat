import { createEvent, createEffect, sample } from 'effector'
import {
  $activeChat,
  eventReceived,
  sendingStarted,
  sendingFailed,
  sendingSucceeded,
} from '@/entities/chat'
import { $session, type Session } from '@/entities/session'
import { errorMessage, type TextMessage } from '@/shared/api'

export const sendRequested = createEvent()
export const messageLimit = 4000

type SendRequest = { session: Session; chatId: string; text: string }

const sendFx = createEffect(
  async ({ session, chatId, text }: SendRequest): Promise<TextMessage> => {
    const timestamp = Date.now()
    const id = await session.api.sendMessage(chatId, text, session.signal)
    return { id, chatId, text, timestamp, direction: 'out', status: 'queued' }
  },
)

// Capture the destination before the request. The user may switch chats in flight.
const requestCreated = sample({
  clock: sendRequested,
  source: { session: $session, chat: $activeChat },
  fn: ({ session, chat }): SendRequest | null => {
    const text = chat?.draft.trim()
    if (
      !session ||
      session.signal.aborted ||
      !chat ||
      chat.sending ||
      !text ||
      text.length > messageLimit
    )
      return null
    return { session, chatId: chat.id, text }
  },
})

sample({
  clock: requestCreated,
  filter: (request): request is SendRequest => request !== null,
  target: sendFx,
})
sample({
  clock: sendFx,
  fn: (request) => request.chatId,
  target: sendingStarted,
})
sample({
  clock: sendFx.doneData,
  fn: (message) => ({ type: 'message' as const, message }),
  target: eventReceived,
})
sample({
  clock: sendFx.doneData,
  fn: (message) => message.chatId,
  target: sendingSucceeded,
})
sample({
  clock: sendFx.fail,
  fn: ({ params, error }) => ({
    chatId: params.chatId,
    reason:
      errorMessage(error) + ' Перед повторной отправкой проверьте доставку.',
  }),
  target: sendingFailed,
})
