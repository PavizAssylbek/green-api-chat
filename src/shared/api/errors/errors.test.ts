import { expect, it, vi } from 'vitest'
import { createGreenApi } from '../createGreenApi'
import { credentials, signal } from '../client/httpFixture'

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
