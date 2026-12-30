import { attach, sample } from 'effector'
import { $chats, contactResolved } from '@/entities/chat'
import { $session } from '@/entities/session'
import { ApiError } from '@/shared/api'
import { toChatId } from './phone'

type OpenChatRequest = { phone: string; signal: AbortSignal }

export const openChatFx = attach({
  source: { session: $session, chats: $chats },
  async effect({ session, chats }, request: OpenChatRequest) {
    if (!session) throw new ApiError('Подключитесь к GREEN-API.')
    const phoneId = toChatId(request.phone)
    if (!phoneId) throw new ApiError('Введите от 8 до 15 цифр с кодом страны.')

    const signal = AbortSignal.any([session.signal, request.signal])
    const cached = chats.find((chat) => chat.id === phoneId)?.recipientId
    const recipientId =
      cached ?? (await session.api.checkWhatsapp(phoneId, signal))
    signal.throwIfAborted()
    return { phoneId, recipientId }
  },
})

sample({ clock: openChatFx.doneData, target: contactResolved })
