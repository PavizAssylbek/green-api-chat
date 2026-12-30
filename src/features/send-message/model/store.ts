import { createEffect, createEvent, sample } from 'effector'
import {
  $activeChat,
  eventReceived,
  sendingStarted,
  sendingFinished,
  type Chat,
  type TextMessage,
} from '@/entities/chat'
import { $session, type Session } from '@/entities/session'
import { errorMessage } from '@/shared/api'

export const sendRequested = createEvent()
export const messageLimit = 20_000

export function canSendMessage(chat: Chat) {
  return (
    chat.pendingSends === 0 &&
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
  clock: sendMessageFx.done,
  fn: ({ params, result }) => ({
    type: 'message' as const,
    message: result,
    insertAt: params.chat.messages.length,
  }),
  target: eventReceived,
})

sample({
  clock: sendMessageFx.finally,
  fn: (outcome) => {
    const { chat } = outcome.params
    if (outcome.status === 'done') return { chatId: chat.id }
    const reason =
      errorMessage(outcome.error) +
      ' Перед повторной отправкой проверьте доставку.'
    return { chatId: chat.id, failure: { draft: chat.draft, reason } }
  },
  target: sendingFinished,
})
