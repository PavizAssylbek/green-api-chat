import { createStore } from 'effector'
import type { GreenApi } from '@/shared/api'

export type Session = {
  api: GreenApi
  signal: AbortSignal
  disconnect: () => void
}

// Each login gets its own Effector scope. The API client never leaves memory.
export const $session = createStore<Session | null>(null, {
  serialize: 'ignore',
})

export async function connect(
  api: GreenApi,
  controller: AbortController,
): Promise<Session> {
  await api.checkInstance(controller.signal)
  controller.signal.throwIfAborted()
  return {
    api,
    signal: controller.signal,
    disconnect: () => controller.abort(),
  }
}
