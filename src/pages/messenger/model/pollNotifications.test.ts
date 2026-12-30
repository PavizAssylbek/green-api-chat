import { afterEach, it, expect, vi } from 'vitest'
import { ApiError, type Notification } from '@/shared/api'
import { pollNotifications } from './pollNotifications'

const item: Notification = {
  receiptId: 12,
  event: {
    typeWebhook: 'outgoingMessageStatus',
    chatId: '123@c.us',
    idMessage: 'x',
    status: 'sent',
  },
}
afterEach(() => {
  vi.useRealTimers()
})

it('processes, awaits acknowledgement and then receives again, including unsupported events', async () => {
  const controller = new AbortController()
  const order: string[] = []
  const queue = [item, { receiptId: 13, event: null }]
  const api = {
    async receiveNotification() {
      order.push('receive')
      return queue.shift() ?? null
    },
    async deleteNotification(id: number) {
      await Promise.resolve()
      order.push('delete ' + id)
      if (!queue.length) controller.abort()
    },
  }
  await pollNotifications(
    api,
    controller.signal,
    () => order.push('event'),
    vi.fn(),
  )
  expect(order).toEqual([
    'receive',
    'event',
    'delete 12',
    'receive',
    'delete 13',
  ])
})

it('backs off after network and acknowledgement failures, then restores connection', async () => {
  vi.useFakeTimers()
  const controller = new AbortController()
  const offline = new ApiError('offline', true)
  const receiveNotification = vi
    .fn()
    .mockRejectedValueOnce(offline)
    .mockResolvedValue(item)
  const deleteNotification = vi
    .fn()
    .mockRejectedValueOnce(offline)
    .mockResolvedValue(undefined)
  const problem = vi.fn((value) => {
    if (!value) controller.abort()
  })
  const task = pollNotifications(
    { receiveNotification, deleteNotification },
    controller.signal,
    vi.fn(),
    problem,
  )
  await vi.advanceTimersByTimeAsync(999)
  expect(receiveNotification).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(2000)
  expect(receiveNotification).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(1)
  await task
  expect(deleteNotification).toHaveBeenCalledTimes(2)
  expect(problem).toHaveBeenLastCalledWith(null)
})

it('stops on credentials errors and never acknowledges a late response after logout', async () => {
  const controller = new AbortController()
  const receiveNotification = vi
    .fn()
    .mockRejectedValueOnce(new ApiError('Нет доступа'))
    .mockResolvedValue(item)
  const api = { receiveNotification, deleteNotification: vi.fn() }
  const problem = vi.fn()
  await pollNotifications(api, controller.signal, vi.fn(), problem)
  expect(problem).toHaveBeenCalledWith({
    message: 'Нет доступа',
    stopped: true,
  })
  expect(receiveNotification).toHaveBeenCalledTimes(1)
  const onEvent = vi.fn()
  const task = pollNotifications(api, controller.signal, onEvent, problem)
  controller.abort()
  await task
  expect(onEvent).not.toHaveBeenCalled()
  expect(api.deleteNotification).not.toHaveBeenCalled()
})

it('cancels the retry timer immediately on logout', async () => {
  vi.useFakeTimers()
  const controller = new AbortController()
  const api = {
    receiveNotification: vi
      .fn()
      .mockRejectedValue(new ApiError('offline', true)),
    deleteNotification: vi.fn(),
  }
  const task = pollNotifications(api, controller.signal, vi.fn(), vi.fn())
  await vi.advanceTimersByTimeAsync(100)
  expect(vi.getTimerCount()).toBe(1)
  controller.abort()
  await task
  expect(vi.getTimerCount()).toBe(0)
  expect(api.receiveNotification).toHaveBeenCalledOnce()
})

it('leaves an unprocessed notification in the queue', async () => {
  const api = {
    receiveNotification: vi.fn().mockResolvedValue(item),
    deleteNotification: vi.fn(),
  }
  const problem = vi.fn()
  await pollNotifications(
    api,
    new AbortController().signal,
    () => {
      throw new Error('sensitive')
    },
    problem,
  )
  expect(api.deleteNotification).not.toHaveBeenCalled()
  expect(problem).toHaveBeenCalledWith({
    stopped: true,
    message: 'Не удалось выполнить операцию.',
  })
})
