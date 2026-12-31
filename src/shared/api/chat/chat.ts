import type { Request } from '../client/client'
import type { GreenApi } from '../types'
import { ApiError } from '../errors/errors'
import { isRecord, isPrivateChat, isNonEmptyString } from '../validation'
import { parseChats } from './getChats'

export function chatMethods(
  request: Request,
): Pick<GreenApi, 'checkWhatsapp' | 'sendMessage' | 'getChats'> {
  return {
    async checkWhatsapp(phoneId, signal) {
      const data = await request('POST', 'checkWhatsapp', signal, {
        data: { chatId: phoneId },
      })
      if (isRecord(data) && data.existsWhatsapp === false)
        throw new ApiError('На этом номере нет аккаунта WhatsApp.')
      if (
        !isRecord(data) ||
        data.existsWhatsapp !== true ||
        !isPrivateChat(data.chatId) ||
        (!data.chatId.endsWith('@lid') && data.chatId !== phoneId)
      )
        throw new ApiError('Не удалось подтвердить номер WhatsApp.')
      return data.chatId
    },
    async sendMessage(chatId, text, signal) {
      const data = await request('POST', 'sendMessage', signal, {
        data: { chatId, message: text },
      })
      if (!isRecord(data) || !isNonEmptyString(data.idMessage))
        throw new ApiError('API не подтвердил отправку.')
      return data.idMessage
    },
    async getChats(count, signal) {
      const data = await request('GET', 'getChats', signal, {
        params: { count },
      })
      return parseChats(data, count)
    },
  }
}
