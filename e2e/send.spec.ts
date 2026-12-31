import { test, expect } from '@playwright/test'
import { mockGreenApi, incomingText } from './fixtures/greenApi'
import { login, first, createChat } from './fixtures/actions'

test('network loss restarts polling without retrying an uncertain send', async ({
  page,
}) => {
  const api = await mockGreenApi(page, {
    offlineOnce: true,
    send: (_body, _queue, route) => route.abort('connectionreset'),
  })
  await login(page)
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('Восстанавливаем связь')
  await expect(alert).toHaveCount(0)
  expect(api.reads).toBeGreaterThan(1)
  await createChat(page, first)
  const composer = page.getByLabel('Сообщение', { exact: true })
  await composer.fill('Проверка связи')
  await page.getByRole('button', { name: 'Отправить' }).click()
  await expect(alert).toContainText('проверьте доставку')
  await expect(composer).toHaveValue('Проверка связи')
  const readsAfterFailure = api.reads
  await expect.poll(() => api.reads).toBeGreaterThan(readsAfterFailure)
  expect(api.sent).toHaveLength(1)
})

test('holding Enter after a reset does not send again until a fresh press', async ({
  page,
}) => {
  const api = await mockGreenApi(page, {
    send: (_body, _queue, route) => route.abort('connectionreset'),
  })
  await login(page)
  await createChat(page, first)
  const composer = page.getByLabel('Сообщение', { exact: true })
  await composer.fill('Один раз')
  await page.keyboard.down('Enter')
  await expect(page.getByRole('alert')).toContainText('проверьте доставку')
  await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
  const reads = api.reads
  await expect.poll(() => api.reads).toBeGreaterThan(reads)
  expect(api.sent).toHaveLength(1)
  await composer.press('Enter')
  await expect.poll(() => api.sent.length).toBe(2)
})

test('shows a delayed SendMessage before its same-second reply', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(1700000000100))
  const history = page.getByRole('log')
  await mockGreenApi(page, {
    async send(body, queue, route) {
      queue.push({
        receiptId: 1,
        body: incomingText(body.chatId, 'Ответ', 1700000000),
      })
      await history.getByText('Ответ').waitFor()
      await route.fulfill({ json: { idMessage: 'out' } })
    },
  })
  await login(page)
  await createChat(page, first)
  const composer = page.getByLabel('Сообщение', { exact: true })
  await composer.fill('Вопрос')
  await composer.press('Enter')
  await expect(history.locator('article p')).toHaveText(['Вопрос', 'Ответ'])
})
