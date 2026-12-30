import axios from 'axios'
import { ApiError, requestError } from './errors'
import { isRecord, isText, parseNotification } from './notifications'
import type { Credentials, GreenApi } from './types'

export const defaultApiUrl = 'https://api.green-api.com'

function validateCredentials(credentials: Credentials) {
  const id = credentials.idInstance.trim()
  const token = credentials.apiTokenInstance.trim()
  const host = credentials.apiUrl.trim().replace(/\/$/, '')
  if (!/^https:\/\/(?:[a-z0-9-]+\.)?api\.green-api\.com$/i.test(host))
    throw new ApiError('Скопируйте HTTPS-адрес apiUrl из кабинета GREEN-API.')
  if (!/^\d{6,15}$/.test(id))
    throw new ApiError('ID инстанса должен содержать от 6 до 15 цифр.')
  if (!/^[a-zA-Z0-9_-]{8,256}$/.test(token))
    throw new ApiError('Проверьте формат токена.')
  return { id, token, host }
}

export function createGreenApi(credentials: Credentials): GreenApi {
  const { id, token, host } = validateCredentials(credentials)
  const client = axios.create({
    baseURL: `${host}/waInstance${id}/`,
    adapter: 'fetch',
    fetchOptions: {
      redirect: 'error',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    },
    withCredentials: false,
  })

  async function request(
    method: 'GET' | 'POST' | 'DELETE',
    endpoint: string,
    signal: AbortSignal,
    options: { suffix?: string; data?: unknown; timeout?: number } = {},
  ): Promise<unknown> {
    try {
      const url = `${endpoint}/${token}${options.suffix ?? ''}`
      const response = await client.request<unknown>({
        method,
        url,
        signal,
        data: options.data,
        timeout: options.timeout ?? 20_000,
      })
      return response.data
    } catch (error) {
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
      throw requestError(error)
    }
  }

  return {
    async checkInstance(signal) {
      const data = await request('GET', 'getStateInstance', signal)
      if (!isRecord(data) || data.stateInstance !== 'authorized')
        throw new ApiError(
          'Подключите WhatsApp в кабинете GREEN-API и повторите вход.',
        )
    },
    async sendMessage(chatId, text, signal) {
      const data = await request('POST', 'sendMessage', signal, {
        data: { chatId, message: text },
      })
      if (!isRecord(data) || !isText(data.idMessage))
        throw new ApiError('API не подтвердил отправку.')
      return data.idMessage
    },
    async receiveNotification(signal) {
      const data = await request('GET', 'receiveNotification', signal, {
        suffix: '?receiveTimeout=20',
        timeout: 30_000,
      })
      return parseNotification(data)
    },
    async deleteNotification(receiptId, signal) {
      const data = await request('DELETE', 'deleteNotification', signal, {
        suffix: '/' + receiptId,
      })
      if (!isRecord(data) || data.result !== true)
        throw new ApiError('Не удалось подтвердить уведомление.', true)
    },
  }
}
