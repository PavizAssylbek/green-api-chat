export type Credentials = {
  idInstance: string
  apiTokenInstance: string
  apiUrl: string
}

export type DeliveryStatus = 'queued' | 'sent' | 'delivered' | 'read' | 'failed'

export type TextMessage = {
  chatId: string
  id: string
  text: string
  timestamp: number
  direction: 'in' | 'out'
  status?: DeliveryStatus
}

export type ChatEvent =
  | { type: 'message'; message: TextMessage }
  | { type: 'status'; chatId: string; id: string; status: DeliveryStatus }

export type Notification = {
  receiptId: number
  event: ChatEvent | null
}

export interface GreenApi {
  checkInstance(signal: AbortSignal): Promise<void>
  sendMessage(
    chatId: string,
    text: string,
    signal: AbortSignal,
  ): Promise<string>
  receiveNotification(signal: AbortSignal): Promise<Notification | null>
  deleteNotification(receiptId: number, signal: AbortSignal): Promise<void>
}
