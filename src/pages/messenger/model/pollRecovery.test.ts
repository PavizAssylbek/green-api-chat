import { afterEach, it, expect, vi } from 'vitest'
import { ApiError, type Notification } from '@/shared/api'
import { pollNotifications } from './pollNotifications'

const item: Notification = { receiptId: 12, event: null }

afterEach(() => {
  vi.useRealTimers()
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
