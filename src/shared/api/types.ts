import type { Notification } from './notification/types'

export type RecentChat = { id: string; name?: string; newChatId?: string }
export type Credentials = {
  idInstance: string
  apiTokenInstance: string
  apiUrl: string
}

export interface GreenApi {
  checkInstance(signal: AbortSignal): Promise<void>
  getChats(count: number, signal: AbortSignal): Promise<RecentChat[]>
  checkWhatsapp(phoneId: string, signal: AbortSignal): Promise<string>
  sendMessage(
    chatId: string,
    text: string,
    signal: AbortSignal,
  ): Promise<string>
  receiveNotification(signal: AbortSignal): Promise<Notification | null>
  deleteNotification(receiptId: number, signal: AbortSignal): Promise<void>
}
