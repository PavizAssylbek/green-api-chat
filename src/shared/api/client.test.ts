import { afterEach, expect, it, vi } from 'vitest'
import { createGreenApi } from './client'
import { parseNotification } from './notifications'

const credentials = {
  apiUrl: 'https://1234.api.green-api.com/',
  idInstance: '1234000000',
  apiTokenInstance: 'fictional-token',
}
const signal = new AbortController().signal
afterEach(() => {
  vi.unstubAllGlobals()
})

it('calls the WhatsApp HTTP endpoints with the expected payload and methods', async () => {
  const responses: unknown[] = [
    { stateInstance: 'authorized' },
    { idMessage: 'out' },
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
  ]
  const requests: Request[] = []
  vi.stubGlobal('fetch', async (request: Request) => {
    requests.push(request.clone())
    return Response.json(responses.shift())
  })
  const api = createGreenApi(credentials)
  await api.checkInstance(signal)
  expect(await api.sendMessage('77000000000@c.us', 'Привет', signal)).toBe(
    'out',
  )
  const notification = await api.receiveNotification(signal)
  expect(notification?.event).toMatchObject({
    typeWebhook: 'incomingMessageReceived',
    idMessage: 'in',
    text: 'Ответ',
    timestamp: 1700000000,
  })
  await api.deleteNotification(123, signal)
  expect(await api.receiveNotification(signal)).toBeNull()
  expect(requests.map((req) => req.method)).toEqual([
    'GET',
    'POST',
    'GET',
    'DELETE',
    'GET',
  ])
  expect(requests[0]?.url).toBe(
    'https://1234.api.green-api.com/waInstance1234000000/getStateInstance/fictional-token',
  )
  expect(requests[0]?.redirect).toBe('error')
  expect(await requests[1]?.json()).toEqual({
    chatId: '77000000000@c.us',
    message: 'Привет',
  })
  expect(requests[2]?.url).toContain(
    '/receiveNotification/fictional-token?receiveTimeout=20',
  )
  expect(requests[3]?.url).toContain('/deleteNotification/fictional-token/123')
})

it.each([401, 403, 429, 500])(
  'sanitizes HTTP %i errors and sends only once',
  async (status) => {
    const fetcher = vi.fn(
      async () => new Response(credentials.apiTokenInstance, { status }),
    )
    vi.stubGlobal('fetch', fetcher)
    const api = createGreenApi(credentials)
    const result = api.sendMessage('123@c.us', 'test', signal)
    await expect(result).rejects.toMatchObject({
      name: 'ApiError',
      retryable: status >= 429,
    })
    await expect(result).rejects.not.toThrow(credentials.apiTokenInstance)
    expect(fetcher).toHaveBeenCalledTimes(1)
  },
)

it.each([
  'https://api.green-api.com.evil.test',
  'https://api.green-api.com@evil.test',
  'http://api.green-api.com',
  'https://api.green-api.com/path',
])('rejects an unsafe host %s', (apiUrl) => {
  expect(() => createGreenApi({ ...credentials, apiUrl })).toThrow()
})

it('rejects malformed receipts and skips media', () => {
  expect(() => parseNotification({ receiptId: '123', body: {} })).toThrow()
  expect(
    parseNotification({
      receiptId: 1,
      body: {
        typeWebhook: 'incomingMessageReceived',
        idMessage: 'image1',
        timestamp: 1700000000,
        senderData: { chatId: '77000000000@c.us' },
        messageData: { typeMessage: 'imageMessage' },
      },
    }),
  ).toEqual({ receiptId: 1, event: null })
})

it('cancels a pending long poll at disconnect', async () => {
  const controller = new AbortController()
  const fetcher = vi.fn(
    (request: Request) =>
      new Promise<Response>((_, reject) => {
        request.signal.addEventListener(
          'abort',
          () => reject(request.signal.reason),
          { once: true },
        )
      }),
  )
  vi.stubGlobal('fetch', fetcher)
  const pending = createGreenApi(credentials).receiveNotification(
    controller.signal,
  )
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalledOnce())
  controller.abort()
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  expect(fetcher.mock.calls[0]?.[0].signal.aborted).toBe(true)
})

it('treats a rejected delete as a recoverable queue failure', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ result: false }))
  await expect(
    createGreenApi(credentials).deleteNotification(123, signal),
  ).rejects.toMatchObject({ retryable: true })
})

it.each([
  ['notAuthorized', 'QR-коду'],
  ['blocked', 'заблокирован'],
  ['starting', 'запускается'],
  ['sleepMode', 'спящем'],
  ['suspended', 'ограничения'],
  ['unexpected', 'определить состояние'],
])(
  'explains why an instance in state %s cannot connect',
  async (stateInstance, reason) => {
    vi.stubGlobal('fetch', async () => Response.json({ stateInstance }))
    await expect(
      createGreenApi(credentials).checkInstance(signal),
    ).rejects.toThrow(reason)
  },
)

it('resolves a phone to a private WhatsApp ID before sending', async () => {
  const fetcher = vi.fn<(request: Request) => Promise<Response>>(async () =>
    Response.json({ existsWhatsapp: true, chatId: '99123@lid' }),
  )
  vi.stubGlobal('fetch', fetcher)
  const phone = '77000000001@c.us'
  await expect(
    createGreenApi(credentials).checkWhatsapp(phone, signal),
  ).resolves.toBe('99123@lid')
  const request = fetcher.mock.calls[0]![0]
  expect(request.method).toBe('POST')
  expect(request.url).toContain('/checkWhatsapp/')
  expect(await request.json()).toEqual({ chatId: phone })
})
it.each([
  { existsWhatsapp: false },
  { exist: false },
  { chatId: '123@lid' },
  { existsWhatsapp: 'true', chatId: '123@lid' },
  { existsWhatsapp: true, chatId: '123@g.us' },
  { existsWhatsapp: true, chatId: '77000000002@c.us' },
  {},
])('refuses unknown or mismatched destinations %o', async (data) => {
  vi.stubGlobal('fetch', async () => Response.json(data))
  await expect(
    createGreenApi(credentials).checkWhatsapp('77000000001@c.us', signal),
  ).rejects.toMatchObject({ retryable: false })
})
it.each([
  [400, 'webhookUrl'],
  [469, 'лимиты тарифа'],
] as const)(
  'stops polling on HTTP %i without exposing the provider error',
  async (status, reason) => {
    vi.stubGlobal('fetch', async () =>
      Response.json(
        { message: 'webhookUrl ' + credentials.apiTokenInstance },
        { status },
      ),
    )
    const result = createGreenApi(credentials).receiveNotification(signal)
    await expect(result).rejects.toThrow(reason)
    await expect(result).rejects.toMatchObject({ retryable: false })
    await expect(result).rejects.not.toThrow(credentials.apiTokenInstance)
  },
)
it('fails closed if the send response does not include a message ID', async () => {
  vi.stubGlobal('fetch', async () => Response.json({}))
  await expect(
    createGreenApi(credentials).sendMessage('123@lid', 'Hi', signal),
  ).rejects.toThrow('не подтвердил')
})
