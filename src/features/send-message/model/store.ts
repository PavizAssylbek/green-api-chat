import { createEffect, createEvent, sample } from 'effector'
import {
  $activeChat,
  eventReceived,
  sendingStarted,
  sendingFailed,
  sendingSucceeded,
  type Chat,
  type TextMessage,
} from '@/entities/chat'
import { $session, type Session } from '@/entities/session'
import { errorMessage } from '@/shared/api'

export const sendRequested = createEvent()
export const messageLimit = 20_000
export function canSendMessage(chat: Chat) {
  return (
    !chat.sending &&
    chat.draft.length <= messageLimit &&
    Boolean(chat.draft.trim())
  )
}

type SendRequest = { session: Session; chat: Chat }

const sendMessageFx = createEffect(
  async ({ session, chat }: SendRequest): Promise<TextMessage> => {
    // Use the captured chat even if the user switches while awaiting the response.
    const timestamp = Date.now()
    const text = chat.draft.trim()
    const id = await session.api.sendMessage(
      chat.recipientId ?? chat.id,
      text,
      session.signal,
    )
    return {
      id,
      chatId: chat.id,
      text,
      timestamp,
      direction: 'out',
      status: 'queued',
    }
  },
)

sample({
  clock: sendRequested,
  source: { session: $session, chat: $activeChat },
  filter: (request): request is SendRequest =>
    Boolean(
      request.session &&
      !request.session.signal.aborted &&
      request.chat &&
      canSendMessage(request.chat),
    ),
  target: sendMessageFx,
})
sample({
  clock: sendMessageFx,
  fn: ({ chat }) => chat.id,
  target: sendingStarted,
})
sample({
  clock: sendMessageFx.doneData,
  fn: (message) => ({ type: 'message' as const, message }),
  target: eventReceived,
})
sample({
  clock: sendMessageFx.doneData,
  fn: (message) => message.chatId,
  target: sendingSucceeded,
})
sample({
  clock: sendMessageFx.fail,
  fn: ({ params, error }) => ({
    chatId: params.chat.id,
    reason:
      errorMessage(error) + ' Перед повторной отправкой проверьте доставку.',
  }),
  target: sendingFailed,
})
