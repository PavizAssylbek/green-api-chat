import axios from 'axios'
import { requestError, ApiError } from '../errors/errors'
import type { Credentials } from '../types'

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

export function createRequest(credentials: Credentials) {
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

  return async function request(
    method: 'GET' | 'POST' | 'DELETE',
    endpoint: string,
    signal: AbortSignal,
    options: {
      params?: Record<string, number>
      suffix?: string
      data?: unknown
      timeout?: number
    } = {},
  ): Promise<unknown> {
    try {
      const url = `${endpoint}/${token}${options.suffix ?? ''}`
      const response = await client.request<unknown>({
        method,
        url,
        signal,
        params: options.params,
        data: options.data,
        timeout: options.timeout ?? 20_000,
      })
      return response.data
    } catch (error) {
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError')
      throw requestError(error, endpoint)
    }
  }
}

export type Request = ReturnType<typeof createRequest>
