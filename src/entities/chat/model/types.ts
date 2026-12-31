export type DeliveryStatus =
  | 'queued'
  | 'sent'
  | 'delivered'
  | 'read'
  | 'failed'
  | 'noAccount'
  | 'suspended'

type MessageBase = {
  id: string
  chatId: string
  text: string
  timestamp: number
}

export type TextMessage = MessageBase &
  (
    | { direction: 'in'; status?: never }
    | { direction: 'out'; status: DeliveryStatus }
  )

export type StatusChange = {
  type: 'status'
  chatId: string
  id: string
  status: DeliveryStatus
}

export type MessageEvent = {
  type: 'message'
  message: TextMessage
  // The history length at submit time. Webhooks do not supply a position.
  insertAt?: number
}

export type ChatEvent = MessageEvent | StatusChange

export type Chat = {
  id: string
  name?: string
  imported?: boolean
  recipientId?: string
  messages: TextMessage[]
  draft: string
  pendingSends: number
  error: string | null
  unread: number
}

export type Inbox = {
  chats: Chat[]
  earlyStatuses: Map<string, DeliveryStatus>
  aliases: Map<string, string>
}
