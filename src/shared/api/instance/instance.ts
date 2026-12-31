import type { Request } from '../client/client'
import type { GreenApi } from '../types'
import { instanceError } from '../errors/errors'
import { isRecord } from '../validation'

export function instanceMethods(
  request: Request,
): Pick<GreenApi, 'checkInstance'> {
  return {
    async checkInstance(signal) {
      const data = await request('GET', 'getStateInstance', signal)
      const state = isRecord(data) ? data.stateInstance : null
      if (state !== 'authorized') throw instanceError(state)
    },
  }
}
