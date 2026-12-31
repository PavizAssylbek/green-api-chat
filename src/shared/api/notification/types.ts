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
