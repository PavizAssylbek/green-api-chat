import { isAxiosError } from 'axios'

export class ApiError extends Error {
  constructor(
    message: string,
    readonly retryable = false,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

// AxiosError.config.url contains the token. Only pass sanitized errors to the app.
export function requestError(error: unknown): ApiError {
  if (!isAxiosError(error)) return new ApiError('Не удалось выполнить запрос.')
  const status = error.response?.status
  if (!status)
    return new ApiError(
      'Нет связи с GREEN-API. Проверьте интернет и адрес сервера.',
      true,
    )
  if (status === 401 || status === 403 || status === 404)
    return new ApiError('Проверьте ID инстанса, токен и адрес сервера.')
  if (status === 429)
    return new ApiError('Слишком много запросов к GREEN-API.', true)
  if (status === 469)
    return new ApiError('Проверьте лимиты тарифа в кабинете GREEN-API.')
  return new ApiError(
    `Ошибка GREEN-API (HTTP ${status}).`,
    status === 408 || status >= 500,
  )
}

export function errorMessage(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : 'Не удалось выполнить операцию.'
}
