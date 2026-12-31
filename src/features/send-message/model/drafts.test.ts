import { allSettled, scopeBind } from 'effector'
import { expect, it, vi } from 'vitest'
import { $activeChat, contactResolved } from '@/entities/chat'
import { sendRequested } from './store'
import { setup, first } from './sendFixture'

const lid = '123@lid'

it('keeps both unsent drafts when two addresses resolve to one contact', async () => {
  const { scope, open, edit } = setup(vi.fn())
  open(lid)
  edit({ chatId: lid, text: 'Второй текст' })
  await allSettled(contactResolved, {
    scope,
    params: { phoneId: first, recipientId: lid },
  })
  expect(scope.getState($activeChat)?.draft).toBe('Привет\nВторой текст')
})

it.each([true, false])(
  'preserves unsent text when a LID send finishes after contact resolution (success %s)',
  async (success) => {
    const { scope, open, edit } = setup(async () => {
      if (!success) throw new Error()
      return 'out'
    })
    open(lid)
    edit({ chatId: lid, text: 'Отправляемое' })
    scopeBind(sendRequested, { scope })()
    scopeBind(contactResolved, { scope })({ phoneId: first, recipientId: lid })
    await allSettled(scope)
    const chat = scope.getState($activeChat)
    expect(chat?.draft).toBe(success ? 'Привет' : 'Привет\nОтправляемое')
    expect(chat?.messages).toHaveLength(success ? 1 : 0)
    expect(chat?.id).toBe(first)
  },
)
