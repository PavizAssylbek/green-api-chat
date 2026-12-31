import { it, expect, vi } from 'vitest'
import { connect } from './session'

function setup() {
  const controller = new AbortController()
  const api = {
    checkInstance: vi.fn().mockResolvedValue(undefined),
    checkWhatsapp: vi.fn(),
    getChats: vi.fn(),
    sendMessage: vi.fn(),
    receiveNotification: vi.fn(),
    deleteNotification: vi.fn(),
  }
  return { api, controller }
}
it('ignores a successful response after login cancellation', async () => {
  const { api, controller } = setup()
  const pending = connect(api, controller)
  controller.abort()
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
})
it('disconnects all session requests with one signal', async () => {
  const { api, controller } = setup()
  const session = await connect(api, controller)
  expect(api.checkInstance).toHaveBeenCalledWith(session.signal)
  session.disconnect()
  expect(session.signal.aborted).toBe(true)
})
