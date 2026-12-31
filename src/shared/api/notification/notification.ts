import type { Request } from '../client/client'
import type { GreenApi } from '../types'
import { ApiError } from '../errors/errors'
import { isRecord } from '../validation'
import { parseNotification } from './parseNotification'

export function notificationMethods(
  request: Request,
): Pick<GreenApi, 'receiveNotification' | 'deleteNotification'> {
  return {
    async receiveNotification(signal) {
      const data = await request('GET', 'receiveNotification', signal, {
        params: { receiveTimeout: 20 },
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
