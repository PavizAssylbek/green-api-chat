import { allSettled, fork } from 'effector'
import { expect, it, vi } from 'vitest'
import { $activeChat, $chats } from '@/entities/chat'
import { $session } from '@/entities/session'
import { openChatFx } from './openChat'

function setup() {
  const checkWhatsapp = vi.fn().mockResolvedValue('123@lid')
  const api = {
    checkWhatsapp,
    checkInstance: vi.fn(),
    getChats: vi.fn(),
    sendMessage: vi.fn(),
    receiveNotification: vi.fn(),
    deleteNotification: vi.fn(),
  }
  const controller = new AbortController()
  const session = {
    api,
    signal: controller.signal,
    disconnect: () => controller.abort(),
  }
  const scope = fork({ values: [[$session, session]] })
  const form = new AbortController()
  const open = (phone: string) =>
    allSettled(openChatFx, { scope, params: { phone, signal: form.signal } })
  return { checkWhatsapp, scope, open, form, session }
}

it('validates a number before checking WhatsApp', async () => {
  const { scope, open, checkWhatsapp } = setup()
  expect((await open('123')).status).toBe('fail')
  expect(checkWhatsapp).not.toHaveBeenCalled()
  expect(scope.getState($chats)).toEqual([])
})

it('reuses a confirmed address when the same number is entered in another format', async () => {
  const { scope, open, checkWhatsapp } = setup()
  await open('+7 (700) 000 00 01')
  await open('77000000001')
  expect(checkWhatsapp).toHaveBeenCalledOnce()
  expect(scope.getState($chats)).toHaveLength(1)
  expect(scope.getState($activeChat)).toMatchObject({
    id: '77000000001@c.us',
    recipientId: '123@lid',
  })
})

it.each(['dismiss', 'logout'])(
  'ignores a late contact lookup after %s',
  async (action) => {
    const { scope, open, form, session } = setup()
    const pending = open('77000000001')
    if (action === 'dismiss') form.abort()
    else session.disconnect()
    expect((await pending).status).toBe('fail')
    expect(scope.getState($activeChat)).toBeNull()
  },
)
