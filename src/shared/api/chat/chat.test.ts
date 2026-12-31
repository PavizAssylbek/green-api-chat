import { expect, it, vi } from 'vitest'
import { createGreenApi } from '../createGreenApi'
import { credentials, signal, mockResponses } from '../client/httpFixture'

it('posts text to the selected chat', async () => {
  const requests = mockResponses({ idMessage: 'out' })
  const api = createGreenApi(credentials)
  expect(await api.sendMessage('77000000000@c.us', 'Привет', signal)).toBe(
    'out',
  )
  expect(requests[0]?.method).toBe('POST')
  expect(requests[0]?.url).toContain('/sendMessage/')
  expect(await requests[0]?.json()).toEqual({
    chatId: '77000000000@c.us',
    message: 'Привет',
  })
})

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

it('fails closed if the send response does not include a message ID', async () => {
  vi.stubGlobal('fetch', async () => Response.json({}))
  await expect(
    createGreenApi(credentials).sendMessage('123@lid', 'Hi', signal),
  ).rejects.toThrow('не подтвердил')
})
