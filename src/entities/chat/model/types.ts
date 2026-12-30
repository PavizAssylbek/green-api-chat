export type DeliveryStatus =
  | 'queued'
  | 'sent'
  | 'delivered'
  | 'read'
  | 'failed'
  | 'noAccount'
  | 'suspended'
export type TextMessage = {
  id: string
  chatId: string
  text: string
  timestamp: number
  direction: 'in' | 'out'
  status?: DeliveryStatus
}
export type StatusChange = {
  type: 'status'
  chatId: string
  id: string
  status: DeliveryStatus
}
export type ChatEvent = { type: 'message'; message: TextMessage } | StatusChange
export type Chat = {
  id: string
  recipientId?: string
  messages: TextMessage[]
  draft: string
  sending: boolean
  error: string | null
  unread: number
}
export type Inbox = {
  chats: Chat[]
  earlyStatuses: Map<string, DeliveryStatus>
  aliases: Map<string, string>
}
