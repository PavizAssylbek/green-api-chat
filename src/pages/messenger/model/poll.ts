import {
  ApiError,
  errorMessage,
  type GreenApi,
  type ChatEvent,
} from '@/shared/api'

export type PollProblem = { message: string; stopped: boolean }

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    if (signal.aborted) return resolve()
    function finish() {
      clearTimeout(timer)
      signal.removeEventListener('abort', finish)
      resolve()
    }
    const timer = setTimeout(finish, ms)
    signal.addEventListener('abort', finish, { once: true })
  })
}

export async function pollNotifications(
  api: Pick<GreenApi, 'receiveNotification' | 'deleteNotification'>,
  signal: AbortSignal,
  onEvent: (event: ChatEvent) => void,
  onProblem: (problem: PollProblem | null) => void,
) {
  let delay = 1000
  while (!signal.aborted) {
    try {
      const notification = await api.receiveNotification(signal)
      if (signal.aborted) return
      if (notification) {
        if (notification.event) onEvent(notification.event)
        // Unsupported events must also leave the FIFO queue, otherwise it stalls.
        await api.deleteNotification(notification.receiptId, signal)
      }
      if (signal.aborted) return
      onProblem(null)
      delay = 1000
      if (!notification) await wait(250, signal)
    } catch (error) {
      if (signal.aborted) return
      const stopped = !(error instanceof ApiError && error.retryable)
      onProblem({ message: errorMessage(error), stopped })
      if (stopped) return
      await wait(delay, signal)
      delay = Math.min(delay * 2, 15_000)
    }
  }
}
