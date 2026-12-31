import { test, expect } from '@playwright/test'
import { mockConversation } from './fixtures/conversation'
import {
  login,
  first,
  second,
  label,
  token,
  submitCredentials,
  createChat,
} from './fixtures/actions'

test('connect, send, receive duplicate notifications, change chats and disconnect', async ({
  page,
}, info) => {
  const mobile = info.project.name === 'mobile'
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const api = await mockConversation(page)
  await login(page)
  await expect(page.getByText('Здесь пока пусто')).toBeVisible()
  await createChat(page, first)
  const composer = page.getByLabel('Сообщение', { exact: true })
  await expect(composer).toBeFocused()
  await composer.fill('Привет! Как связь?')
  await composer.press('Enter')
  await expect.poll(() => api.deleted).toEqual([1, 2, 3])
  expect(api.sent).toEqual([
    { chatId: first + '@c.us', message: 'Привет! Как связь?' },
  ])
  const history = page.getByRole('log')
  await expect(history.getByRole('article')).toHaveCount(2)
  await expect(history).toContainText('Доставлено')
  await expect(history.locator('article p')).toHaveText([
    'Привет! Как связь?',
    'Привет! Всё работает.',
  ])
  await expect(history).toContainText('Привет! Всё работает.')
  const back = page.getByRole('button', { name: 'К списку чатов' })
  if (mobile) await back.click()
  await createChat(page, second)
  await expect(history).toHaveCount(1)
  await expect(history.getByRole('article')).toHaveCount(0)
  await composer.fill('Удобно обсудить завтра?')
  if (mobile) await back.click()
  await page
    .getByRole('button', { name: new RegExp(label(first).slice(1)) })
    .click()
  await expect(composer).toHaveValue('')
  await expect(history.getByRole('article')).toHaveCount(2)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await page.screenshot({ path: info.outputPath('chat.png') })

  await page.reload()
  await expect(page.getByRole('heading', { name: label(first) })).toBeVisible()
  await expect(history.locator('article p')).toHaveText([
    'Привет! Как связь?',
    'Привет! Всё работает.',
  ])
  await expect(history).toContainText('Доставлено')
  expect(api.sent).toHaveLength(1)
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    token,
  )
  if (mobile) await back.click()
  await page.getByRole('button', { name: /Черновик/ }).click()
  await expect(composer).toHaveValue('Удобно обсудить завтра?')
  if (mobile) await back.click()
  await page.getByRole('button', { name: 'Отключить' }).click()
  await expect(page.getByPlaceholder('apiTokenInstance')).toHaveValue('')
  expect(
    await page.evaluate(() => JSON.stringify([localStorage, sessionStorage])),
  ).not.toContain(token)
  await page.reload()
  await expect(page.getByPlaceholder('apiTokenInstance')).toBeVisible()
  expect(errors).toEqual([])
  await page.screenshot({ path: info.outputPath('login.png') })
  await submitCredentials(page)
  await expect(page.getByText('Здесь пока пусто')).toBeVisible()
  await expect(page.getByRole('log')).toHaveCount(0)
})
