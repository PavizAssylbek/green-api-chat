import { afterEach, vi } from 'vitest'

export const credentials = {
  apiUrl: 'https://1234.api.green-api.com/',
  idInstance: '1234000000',
  apiTokenInstance: 'fictional-token',
}
export const signal = new AbortController().signal
afterEach(() => {
  vi.unstubAllGlobals()
})

export function mockResponses(...responses: unknown[]) {
  const requests: Request[] = []
  vi.stubGlobal('fetch', async (request: Request) => {
    requests.push(request.clone())
    return Response.json(responses.shift())
  })
  return requests
}
