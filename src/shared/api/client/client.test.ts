import { expect, it, vi } from 'vitest'
import { createGreenApi } from '../createGreenApi'
import { credentials } from './httpFixture'

it.each([
  'https://api.green-api.com.evil.test',
  'https://api.green-api.com@evil.test',
  'http://api.green-api.com',
  'https://api.green-api.com/path',
])('rejects an unsafe host %s', (apiUrl) => {
  expect(() => createGreenApi({ ...credentials, apiUrl })).toThrow()
})

it.each([{ idInstance: 'bad' }, { apiTokenInstance: '' }])(
  'rejects invalid credentials before connecting',
  (fields) => {
    expect(() => createGreenApi({ ...credentials, ...fields })).toThrow()
  },
)

it.each(['poll', 'list'])(
  'cancels the pending %s at disconnect',
  async (kind) => {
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
    const api = createGreenApi(credentials)
    const pending =
      kind === 'poll'
        ? api.receiveNotification(controller.signal)
        : api.getChats(20, controller.signal)
    await vi.waitFor(() => expect(fetcher).toHaveBeenCalledOnce())
    controller.abort()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(fetcher.mock.calls[0]?.[0].signal.aborted).toBe(true)
  },
)
