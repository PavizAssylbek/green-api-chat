import { isAxiosError } from 'axios'
import { isRecord } from '../validation'

export class ApiError extends Error {
  constructor(
    message: string,
    readonly retryable = false,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export function instanceError(state: unknown): ApiError {
  switch (state) {
    case 'notAuthorized':
      return new ApiError(
        'Авторизуйте WhatsApp по QR-коду в кабинете GREEN-API.',
      )
    case 'blocked':
      return new ApiError(
        'Инстанс заблокирован. Обратитесь в поддержку GREEN-API.',
      )
    case 'starting':
      return new ApiError(
        'Инстанс запускается. Повторите вход через несколько минут.',
      )
    case 'suspended':
    case 'yellowCard':
      return new ApiError(
        'На инстансе действуют временные ограничения. Проверьте кабинет GREEN-API.',
      )
    case 'sleepMode':
      return new ApiError(
        'Инстанс в спящем режиме. Проверьте подключение телефона.',
      )
    default:
      return new ApiError('Не удалось определить состояние инстанса.')
  }
}

// Never forward the response body or Axios config. The URL contains the token.
export function requestError(error: unknown, endpoint: string): ApiError {
  if (!isAxiosError(error)) return new ApiError('Не удалось выполнить запрос.')
  const { status, data } = error.response ?? {}
  if (!status)
    return new ApiError(
      'Нет связи с GREEN-API. Проверьте интернет и адрес сервера.',
      true,
    )
  if (status === 400 && endpoint === 'receiveNotification') {
    const reason = isRecord(data) ? data.message : data
    if (typeof reason === 'string' && /webhook[ _-]?url/i.test(reason))
      return new ApiError(
        'В настройках тестового инстанса очистите webhookUrl и подождите минуту.',
      )
  }
  if ([401, 403, 404].includes(status))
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
