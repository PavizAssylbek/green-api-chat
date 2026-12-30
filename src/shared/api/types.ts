export type Credentials = {
  idInstance: string
  apiTokenInstance: string
  apiUrl: string
}

export type ApiStatus =
  | 'sent'
  | 'delivered'
  | 'read'
  | 'failed'
  | 'noAccount'
  | 'suspended'
  | 'notInGroup'

type MessageAddress = { chatId: string; idMessage: string }

// Validated fields only. GREEN-API timestamps are whole Unix seconds.
export type Webhook = MessageAddress &
  (
    | { typeWebhook: 'outgoingMessageStatus'; status: ApiStatus }
    | {
        typeWebhook:
          | 'incomingMessageReceived'
          | 'outgoingAPIMessageReceived'
          | 'outgoingMessageReceived'
        text: string
        timestamp: number
      }
  )

export type Notification = { receiptId: number; event: Webhook | null }
export interface GreenApi {
  checkInstance(signal: AbortSignal): Promise<void>
  checkWhatsapp(phoneId: string, signal: AbortSignal): Promise<string>
  sendMessage(
    chatId: string,
    text: string,
    signal: AbortSignal,
  ): Promise<string>
  receiveNotification(signal: AbortSignal): Promise<Notification | null>
  deleteNotification(receiptId: number, signal: AbortSignal): Promise<void>
}
