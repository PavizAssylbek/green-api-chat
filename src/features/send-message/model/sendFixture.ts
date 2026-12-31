import { fork, scopeBind } from 'effector'
import { vi } from 'vitest'
import { $session } from '@/entities/session'
import { chatOpened, draftChanged } from '@/entities/chat'

export const first = '12345678901@c.us'
export const second = '12345678902@c.us'

export function setup(sendMessage: () => Promise<string>) {
  const api = {
    getChats: vi.fn(),
    sendMessage,
    checkInstance: vi.fn(),
    checkWhatsapp: vi.fn(),
    receiveNotification: vi.fn(),
    deleteNotification: vi.fn(),
  }
  const controller = new AbortController()
  const session = {
    api,
    signal: controller.signal,
    disconnect: vi.fn(),
  }
  const scope = fork({ values: [[$session, session]] })
  const open = scopeBind(chatOpened, { scope })
  const edit = scopeBind(draftChanged, { scope })
  open(first)
  edit({ chatId: first, text: 'Привет' })
  return { scope, open, edit, controller }
}
