import { test, expect } from '@playwright/test'
import { mockGreenApi, incomingText } from './fixtures/greenApi'
import { login, first, label, token, createChat } from './fixtures/actions'

test('invalid credentials show a safe error', async ({ page }) => {
  await page.route(
    (url) => url.protocol === 'https:',
    (route) => route.fulfill({ status: 401, body: token }),
  )
  await login(page)
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('Проверьте ID')
  await expect(alert).not.toContainText(token)
})

test('reload keeps the session offline and clears it when access is revoked', async ({
  page,
}) => {
  const api = await mockGreenApi(page)
  await login(page)
  await createChat(page, first)
  const state = '**/getStateInstance/*'
  await page.route(state, (route) => route.abort('internetdisconnected'), {
    times: 1,
  })
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('Нет связи')
  await expect(page.getByRole('log')).toHaveCount(0)
  await page.getByRole('button', { name: 'Повторить вход' }).click()
  await expect(page.getByRole('heading', { name: label(first) })).toBeVisible()
  expect(api.checks).toBe(1)

  await page.route(state, (route) =>
    route.fulfill({ status: 401, body: token }),
  )
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('Проверьте ID')
  await expect(page.getByRole('log')).toHaveCount(0)
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Подключиться' })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('reload never repeats a pending send and keeps linked addresses', async ({
  page,
}) => {
  const lid = '910000001@lid'
  const api = await mockGreenApi(page, {
    checkPhone: () => lid,
    send: async () => {
      /* leave the request pending until reload */
    },
  })
  await login(page)
  await createChat(page, first)
  const composer = page.getByLabel('Сообщение', { exact: true })
  await composer.fill('Проверка')
  await composer.press('Enter')
  await expect.poll(() => api.sent.length).toBe(1)
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('проверьте доставку')
  await expect(composer).toBeEditable()
  api.queue.push({ receiptId: 1, body: incomingText(lid, 'Ответ') })
  await expect(page.getByRole('log')).toContainText('Ответ')
  expect(api.sent).toHaveLength(1)
})
