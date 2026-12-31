import { createRequest } from './client/client'
import { chatMethods } from './chat/chat'
import { instanceMethods } from './instance/instance'
import { notificationMethods } from './notification/notification'
import type { Credentials, GreenApi } from './types'

export function createGreenApi(credentials: Credentials): GreenApi {
  const request = createRequest(credentials)
  return {
    ...instanceMethods(request),
    ...chatMethods(request),
    ...notificationMethods(request),
  }
}
