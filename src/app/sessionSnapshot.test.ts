import { expect, it } from 'vitest'
import { parseSnapshot } from './sessionSnapshot'

const id = '123@c.us'
const chat = {
  id,
  draft: 'Ответ',
  unread: 0,
  pendingSends: 1,
  messages: [
    {
      id: 'm',
      chatId: id,
      text: 'Привет',
      timestamp: 1,
      direction: 'out',
      status: 'read',
    },
  ],
}
const saved = {
  credentials: {
    idInstance: '123456',
    apiTokenInstance: 'test-only',
    apiUrl: 'https://api.green-api.com',
  },
  activeId: id,
  chats: [chat],
  aliases: [['123@lid', id]],
  earlyStatuses: [['123@lid:m2', 'sent']],
}

it('restores a pre-import snapshot without resubmitting an interrupted send', () => {
  const { inbox, activeId } = parseSnapshot(JSON.stringify(saved))
  expect(activeId).toBe(id)
  expect(inbox.chats[0]).toMatchObject({
    ...chat,
    pendingSends: 0,
    error: expect.stringContaining('проверьте доставку'),
  })
  expect(inbox.aliases.get('123@lid')).toBe(id)
  expect(inbox.earlyStatuses.get('123@lid:m2')).toBe('sent')
})

it.each([
  { credentials: null },
  { chats: [chat, chat] },
  { chats: [{ ...chat, name: {} }] },
  { chats: [{ ...chat, imported: 'true' }] },
  { activeId: 'missing' },
  { aliases: [['123@lid', '456@lid']] },
  { earlyStatuses: [[false, 'sent']] },
])('rejects invalid saved state (case %#)', (invalid) => {
  expect(() =>
    parseSnapshot(JSON.stringify({ ...saved, ...invalid })),
  ).toThrow()
})
