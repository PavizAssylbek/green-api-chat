import { ApiError } from './errors'
import type { ChatEvent, DeliveryStatus, Notification } from './types'

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function deliveryStatus(status: unknown): DeliveryStatus | null {
  switch (status) {
    case 'sent':
    case 'delivered':
    case 'read':
      return status
    case 'failed':
    case 'noAccount':
    case 'notInGroup':
      return 'failed'
    default:
      return null
  }
}

function messageText(data: unknown) {
  if (!isRecord(data)) return
  if (data.typeMessage === 'textMessage' && isRecord(data.textMessageData))
    return data.textMessageData.textMessage
  if (
    data.typeMessage === 'extendedTextMessage' &&
    isRecord(data.extendedTextMessageData)
  )
    return data.extendedTextMessageData.text
}

function isPrivateChat(id: unknown): id is string {
  return typeof id === 'string' && /^\d+@c\.us$/.test(id)
}

function parseEvent(body: Record<string, unknown>): ChatEvent | null {
  const { typeWebhook, idMessage, senderData, timestamp } = body
  if (!isText(idMessage)) return null

  if (typeWebhook === 'outgoingMessageStatus') {
    const status = deliveryStatus(body.status)
    if (!status || !isPrivateChat(body.chatId)) return null
    return { type: 'status', id: idMessage, chatId: body.chatId, status }
  }

  const incoming = typeWebhook === 'incomingMessageReceived'
  if (
    !incoming &&
    typeWebhook !== 'outgoingAPIMessageReceived' &&
    typeWebhook !== 'outgoingMessageReceived'
  )
    return null
  if (!isRecord(senderData) || !isPrivateChat(senderData.chatId)) return null
  if (
    typeof timestamp !== 'number' ||
    !Number.isFinite(new Date(timestamp * 1000).getTime())
  )
    return null

  const text = messageText(body.messageData)
  if (!isText(text)) return null

  return {
    type: 'message',
    message: {
      id: idMessage,
      chatId: senderData.chatId,
      text,
      timestamp: timestamp * 1000,
      direction: incoming ? 'in' : 'out',
      status: incoming ? undefined : 'queued',
    },
  }
}

export function parseNotification(value: unknown): Notification | null {
  if (value === null || value === '') return null
  if (
    !isRecord(value) ||
    typeof value.receiptId !== 'number' ||
    !Number.isSafeInteger(value.receiptId) ||
    value.receiptId <= 0 ||
    !isRecord(value.body)
  ) {
    throw new ApiError('Некорректный ответ GREEN-API. Очередь не подтверждена.')
  }
  return { receiptId: value.receiptId, event: parseEvent(value.body) }
}
