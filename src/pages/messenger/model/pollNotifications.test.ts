import { it, expect, vi } from 'vitest'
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
