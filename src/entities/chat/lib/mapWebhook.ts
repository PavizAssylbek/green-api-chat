import type { Webhook } from '@/shared/api'
import type { ChatEvent } from '../model/types'

export function mapWebhook(event: Webhook): ChatEvent {
  const { chatId, idMessage: id } = event
  if (event.typeWebhook === 'outgoingMessageStatus') {
    return {
      type: 'status',
      chatId,
      id,
      status: event.status === 'notInGroup' ? 'failed' : event.status,
    }
  }

  const message = {
    chatId,
    id,
    timestamp: event.timestamp * 1000,
    text: event.text,
  }
  return {
    type: 'message',
    message:
      event.typeWebhook === 'incomingMessageReceived'
        ? { ...message, direction: 'in' }
        : { ...message, direction: 'out', status: 'queued' },
  }
}
