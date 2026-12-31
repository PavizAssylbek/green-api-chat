import { expect, it, vi } from 'vitest'
import { createGreenApi } from '../createGreenApi'
import { credentials, mockResponses, signal } from '../client/httpFixture'
import { parseChats } from './getChats'

it('requests the activity window once and keeps only supported private chats', async () => {
  const requests = mockResponses([
    { type: 'user', id: '123@c.us', name: ' Анна ' },
    { type: 'group', id: '123@g.us' },
    { type: 'user', id: '456@lid', newChatId: '789@lid', name: ' ' },
    { type: 'user', id: '100', newChatId: '22@g.us' },
    { type: 'group', id: '345@lid' },
    { type: 'user', id: '123@g.us' },
    { type: 'user', id: 'invalid' },
    null,
  ])
  const result = await createGreenApi(credentials).getChats(20, signal)
  expect(requests).toHaveLength(1)
  expect(requests[0]?.method).toBe('GET')
  expect(requests[0]?.url).toContain('/getChats/fictional-token?count=20')
  expect(result).toEqual([
    { id: '123@c.us', name: 'Анна' },
    { id: '456@lid', newChatId: '789@lid' },
    { id: '100@c.us' },
  ])
})

it('bounds an oversized response before filtering', () => {
  const user = { type: 'user', id: '123@lid' }
  expect(parseChats([null, user], 1)).toEqual([])
  expect(parseChats([], 20)).toEqual([])
  expect(() => parseChats({}, 20)).toThrow('список чатов')
})

it('does not expose credentials or retry a failed list request', async () => {
  const fetcher = vi.fn(
    async () => new Response(credentials.apiTokenInstance, { status: 500 }),
  )
  vi.stubGlobal('fetch', fetcher)
  const pending = createGreenApi(credentials).getChats(20, signal)
  await expect(pending).rejects.toMatchObject({ retryable: true })
  await expect(pending).rejects.not.toThrow(credentials.apiTokenInstance)
  expect(fetcher).toHaveBeenCalledOnce()
})
