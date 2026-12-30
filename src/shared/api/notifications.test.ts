import { expect, it } from 'vitest'
import { parseNotification } from './notifications'
const base = {
  typeWebhook: 'incomingMessageReceived',
  senderData: { chatId: '71234567890@c.us' },
  timestamp: 1700000000,
  idMessage: 'm1',
}
function parse(messageData: unknown, extra = {}) {
  return parseNotification({
    receiptId: 12,
    body: { ...base, ...extra, messageData },
  })?.event
}
it.each(['71234567890@c.us', '456789@lid'])(
  'reads the reply rather than the original text for %s',
  (chatId) => {
    const event = parse(
      {
        typeMessage: 'quotedMessage',
        extendedTextMessageData: { text: 'Мой ответ' },
        quotedMessage: { textMessage: 'Исходный текст' },
      },
      { senderData: { chatId } },
    )
    expect(event).toMatchObject({ chatId, text: 'Мой ответ' })
  },
)
it.each(['textMessage', 'quotedMessage', 'extendedTextMessage'])(
  'rejects a broken %s instead of consuming it',
  (typeMessage) => {
    expect(() => parse({ typeMessage })).toThrow()
  },
)
it('ignores unsupported media and group chats with valid envelopes', () => {
  expect(parse({ typeMessage: 'imageMessage' })).toBeNull()
  expect(
    parse(
      { typeMessage: 'textMessage', textMessageData: { textMessage: 'Hi' } },
      { senderData: { chatId: '123@g.us' } },
    ),
  ).toBeNull()
})
it.each(['noAccount', 'failed', 'suspended'])(
  'preserves the %s status',
  (status) => {
    expect(
      parse(undefined, {
        typeWebhook: 'outgoingMessageStatus',
        chatId: '123@lid',
        status,
      }),
    ).toMatchObject({ status })
  },
)
