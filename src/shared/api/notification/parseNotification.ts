import { ApiError } from '../errors/errors'
import { isRecord, isNonEmptyString, isPrivateChat } from '../validation'
import type { Webhook, Notification, ApiStatus } from './types'

export class MalformedNotification extends ApiError {
  constructor(readonly receiptId?: number) {
    super('Не удалось прочитать уведомление GREEN-API. Оно осталось в очереди.')
  }
}

function parseStatus(value: unknown): ApiStatus | null {
  switch (value) {
    case 'sent':
    case 'delivered':
    case 'read':
    case 'failed':
    case 'noAccount':
    case 'notInGroup':
    case 'suspended':
      return value
    case 'yellowCard':
      return 'suspended'
    default:
      return null
  }
}

// null means intentionally unsupported. undefined indicates broken data.
function readText(data: unknown): string | null | undefined {
  if (!isRecord(data) || !isNonEmptyString(data.typeMessage)) return undefined
  let text: unknown
  switch (data.typeMessage) {
    case 'textMessage':
      if (isRecord(data.textMessageData))
        text = data.textMessageData.textMessage
      break
    case 'quotedMessage':
    case 'extendedTextMessage':
      if (isRecord(data.extendedTextMessageData))
        text = data.extendedTextMessageData.text
      break
    default:
      return null
  }
  if (!isNonEmptyString(text)) return undefined
  return text
}

function parseWebhook(
  body: Record<string, unknown>,
): Webhook | null | undefined {
  const { typeWebhook, idMessage, senderData, timestamp } = body
  if (!isNonEmptyString(typeWebhook)) return undefined
  if (typeWebhook === 'outgoingMessageStatus') {
    const status = parseStatus(body.status)
    if (!status || !isPrivateChat(body.chatId)) return null
    if (!isNonEmptyString(idMessage)) return undefined
    return { typeWebhook, chatId: body.chatId, idMessage, status }
  }
  if (
    typeWebhook !== 'incomingMessageReceived' &&
    typeWebhook !== 'outgoingMessageReceived' &&
    typeWebhook !== 'outgoingAPIMessageReceived'
  )
    return null
  if (!isRecord(senderData) || !isNonEmptyString(senderData.chatId))
    return undefined
  if (!isPrivateChat(senderData.chatId)) {
    if (/@(g\.us|broadcast|newsletter)$/.test(senderData.chatId)) return null
    return undefined
  }
  const text = readText(body.messageData)
  if (text === null || text === undefined) return text
  if (
    !isNonEmptyString(idMessage) ||
    typeof timestamp !== 'number' ||
    !Number.isInteger(timestamp) ||
    timestamp < 0 ||
    timestamp > 8.64e12
  )
    return undefined
  return { typeWebhook, chatId: senderData.chatId, idMessage, timestamp, text }
}

export function parseNotification(value: unknown): Notification | null {
  if (value === null || value === '') return null
  if (
    !isRecord(value) ||
    typeof value.receiptId !== 'number' ||
    !Number.isSafeInteger(value.receiptId) ||
    value.receiptId <= 0
  )
    throw new MalformedNotification()
  const { receiptId, body } = value
  const event = isRecord(body) ? parseWebhook(body) : undefined
  if (event === undefined) throw new MalformedNotification(receiptId)
  return { receiptId, event }
}
