import { test, expect } from '@playwright/test'
import { mockGreenApi, incomingText } from './fixtures/greenApi'
import { login, first } from './fixtures/actions'

test('a retry keeps a malformed FIFO head until the user confirms skipping it', async ({
  page,
}) => {
  const api = await mockGreenApi(page)
  api.queue.push(
    { receiptId: 8, body: { typeWebhook: 'incomingMessageReceived' } },
    {
      receiptId: 9,
      body: incomingText(first + '@c.us', 'Следующее сообщение'),
    },
  )
  await login(page)
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('осталось в очереди')
  await page.getByRole('button', { name: 'Возобновить получение' }).click()
  await expect.poll(() => api.reads).toBe(2)
  await expect(alert).toContainText('осталось в очереди')
  const skip = page.getByRole('button', { name: 'Пропустить уведомление' })
  page.once('dialog', (dialog) => dialog.dismiss())
  await skip.click()
  expect(api.deleted).toEqual([])
  expect(api.queue[0]?.receiptId).toBe(8)
  page.once('dialog', (dialog) => dialog.accept())
  await skip.click()
  await expect.poll(() => api.deleted).toEqual([8, 9])
  await expect(alert).toHaveCount(0)
  await expect(page.getByText('Следующее сообщение')).toBeVisible()
})
