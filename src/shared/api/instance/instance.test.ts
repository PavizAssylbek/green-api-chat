import { expect, it, vi } from 'vitest'
import { createGreenApi } from '../createGreenApi'
import { credentials, signal, mockResponses } from '../client/httpFixture'

it('checks the instance on the selected host without following redirects', async () => {
  const requests = mockResponses({ stateInstance: 'authorized' })
  const api = createGreenApi(credentials)
  await api.checkInstance(signal)
  expect(requests[0]?.method).toBe('GET')
  expect(requests[0]?.url).toBe(
    'https://1234.api.green-api.com/waInstance1234000000/getStateInstance/fictional-token',
  )
  expect(requests[0]?.redirect).toBe('error')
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
