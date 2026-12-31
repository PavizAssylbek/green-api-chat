import { expect, it, vi } from 'vitest'
import { createGreenApi } from '../createGreenApi'
import { credentials, signal, mockResponses } from '../client/httpFixture'

it('receives, acknowledges and reads the empty queue', async () => {
  const requests = mockResponses(
    {
      receiptId: 123,
      body: {
        typeWebhook: 'incomingMessageReceived',
        idMessage: 'in',
        timestamp: 1700000000,
        senderData: { chatId: '77000000000@c.us' },
        messageData: {
          typeMessage: 'extendedTextMessage',
          extendedTextMessageData: { text: 'Ответ' },
        },
      },
    },
    { result: true },
    null,
  )
  const api = createGreenApi(credentials)
  const notification = await api.receiveNotification(signal)
  expect(notification?.event).toMatchObject({
    typeWebhook: 'incomingMessageReceived',
    idMessage: 'in',
    text: 'Ответ',
    timestamp: 1700000000,
  })
  await api.deleteNotification(123, signal)
  expect(await api.receiveNotification(signal)).toBeNull()
  expect(requests.map((req) => req.method)).toEqual(['GET', 'DELETE', 'GET'])
  expect(requests[0]?.url).toContain(
    '/receiveNotification/fictional-token?receiveTimeout=20',
  )
  expect(requests[1]?.url).toContain('/deleteNotification/fictional-token/123')
})

it('treats a rejected delete as a recoverable queue failure', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ result: false }))
  await expect(
    createGreenApi(credentials).deleteNotification(123, signal),
  ).rejects.toMatchObject({ retryable: true })
})
