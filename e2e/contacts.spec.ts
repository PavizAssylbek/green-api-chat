import { test, expect } from '@playwright/test'
import { mockGreenApi } from './fixtures/greenApi'
import { login, first, second, label, createChat } from './fixtures/actions'

test('resolves a private contact and combines quotes and statuses across both IDs', async ({
  page,
}) => {
  const lid = '910000001@lid'
  const api = await mockGreenApi(page, {
    checkPhone: (phone) => (phone === first + '@c.us' ? lid : null),
    send(_body, queue, route) {
      queue.push({
        receiptId: 1,
        body: {
          typeWebhook: 'outgoingMessageStatus',
          chatId: lid,
          idMessage: 'sent',
          status: 'suspended',
        },
      })
      for (const chatId of [lid, first + '@c.us']) {
        queue.push({
          receiptId: queue.length + 1,
          body: {
            typeWebhook: 'incomingMessageReceived',
            idMessage: 'reply',
            senderData: { chatId },
            timestamp: Math.floor(Date.now() / 1000) + 1,
            messageData: {
              typeMessage: 'quotedMessage',
              extendedTextMessageData: { text: 'Вижу ответ' },
              quotedMessage: { textMessage: 'Старый текст' },
            },
          },
        })
      }
      return route.fulfill({ json: { idMessage: 'sent' } })
    },
  })
  await login(page)
  await page.getByRole('button', { name: 'Новый чат' }).click()
  const input = page.getByLabel('Номер телефона')
  const open = page.getByRole('button', { name: 'Открыть чат' })
  await input.fill(second)
  await open.click()
  await expect(
    page.getByText('На этом номере нет аккаунта WhatsApp.'),
  ).toBeVisible()
  await input.fill(label(first))
  await open.click()
  const composer = page.getByLabel('Сообщение', { exact: true })
  const longText = 'а'.repeat(20001)
  await composer.fill(longText)
  await expect(page.getByRole('alert')).toContainText('20001 / 20000')
  await expect(page.getByRole('button', { name: 'Отправить' })).toBeDisabled()
  await expect(composer).toHaveValue(longText)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await composer.fill('Строка')
  await composer.press('Shift+Enter')
  await expect(composer).toHaveValue('Строка\n')
  await composer.press('Enter')
  const log = page.getByRole('log')
  await expect(log).toContainText('Отправка ограничена')
  await expect(log).toContainText('Вижу ответ')
  await expect.poll(() => api.queue.length).toBe(0)
  await expect(log.getByRole('article')).toHaveCount(2)
  await expect(log).not.toContainText('Старый текст')
  expect(api.sent[0]?.chatId).toBe(lid)
  const back = page.getByRole('button', { name: 'К списку чатов' })
  if (await back.isVisible()) await back.click()
  await createChat(page, first)
  expect(api.checks).toBe(2)
  await expect(log.getByRole('article')).toHaveCount(2)
})
