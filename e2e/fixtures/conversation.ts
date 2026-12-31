import type { Page } from '@playwright/test'
import { mockGreenApi, incomingText } from './greenApi'

export function mockConversation(page: Page) {
  return mockGreenApi(page, {
    send(body, queue, route) {
      const incoming = incomingText(body.chatId, 'Привет! Всё работает.')
      queue.push(
        {
          receiptId: 1,
          body: {
            typeWebhook: 'outgoingMessageStatus',
            chatId: body.chatId,
            idMessage: 'out-1',
            status: 'delivered',
          },
        },
        { receiptId: 2, body: incoming },
        { receiptId: 3, body: incoming },
      )
      return route.fulfill({ json: { idMessage: 'out-1' } })
    },
  })
}
