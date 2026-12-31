import { test, expect, type Route } from '@playwright/test'
import { login, createChat, first, label, token } from './fixtures/actions'
import { mockGreenApi, incomingText } from './fixtures/greenApi'

test('imports private chats once and refreshes metadata after F5', async ({
  page,
}, info) => {
  const json = [
    { type: 'user', id: '123@lid', name: 'Анна' },
    { type: 'group', id: '101@g.us', name: 'Группа' },
    { type: 'user', id: first + '@c.us' },
    { type: 'user', id: '123@lid' },
    { type: 'user', id: '456@lid', name: 'Михаил' },
    { type: 'user', id: '789@lid' },
  ]
  const api = await mockGreenApi(page, {
    getChats: (route) => route.fulfill({ json }),
  })
  await login(page)
  await expect(page.getByText('Последние 20 чатов')).toBeVisible()
  const list = page.getByRole('navigation')
  await expect(list.getByRole('button')).toHaveCount(4)
  await expect(list).toContainText(label(first))
  await expect(list).toContainText('WhatsApp · 789')
  await expect(list).not.toContainText('Группа')
  await page.screenshot({ path: info.outputPath('recent.png') })
  await list.getByText('Анна').click()
  const input = page.getByLabel('Сообщение', { exact: true })
  await input.fill('Жду ответа')
  expect(api.chatRequests).toEqual(['?count=20'])
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Анна' })).toBeVisible()
  await expect(input).toHaveValue('Жду ответа')
  await expect.poll(() => api.chatRequests).toEqual(['?count=20', '?count=20'])
  await input.press('Enter')
  await expect
    .poll(() => api.sent)
    .toEqual([{ chatId: '123@lid', message: 'Жду ответа' }])
})

test('a slow list never blocks a new chat or overwrites live messages', async ({
  page,
}) => {
  let pending: Route | undefined
  const api = await mockGreenApi(page, {
    getChats: async (route) => {
      pending = route
    },
  })
  await login(page)
  await expect(page.getByText('Загружаем чаты…')).toBeVisible()
  await createChat(page, first)
  const id = first + '@c.us'
  api.queue.push({ receiptId: 42, body: incomingText(id, 'Уже здесь') })
  const log = page.getByRole('log')
  await expect(log).toContainText('Уже здесь')
  const input = page.getByLabel('Сообщение', { exact: true })
  await input.fill('Не потерять')
  await pending!.fulfill({ json: [{ type: 'user', id, name: 'Борис' }] })
  await expect(page.getByRole('heading', { name: 'Борис' })).toBeVisible()
  await expect(log.getByRole('article')).toHaveCount(1)
  await expect(input).toHaveValue('Не потерять')
  expect(api.chatRequests).toHaveLength(1)
})

test('list errors are safe and leave manual chat creation available', async ({
  page,
}) => {
  const api = await mockGreenApi(page, {
    getChats: (route) => route.fulfill({ status: 500, body: token }),
  })
  await login(page)
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('Не удалось загрузить чаты')
  await expect(alert).not.toContainText(token)
  await createChat(page, first)
  expect(api.chatRequests).toHaveLength(1)
})
