import { test, expect, type Page } from '@playwright/test'
import { mockGreenApi, incomingText } from './fixtures/greenApi'

const first = '77000000001'
const second = '77000000002'
const token = 'test-token-only'

function label(phone: string) {
  return '+7 700 000 00 ' + phone.slice(-2)
}

async function login(page: Page) {
  await page.goto('/')
  await submitCredentials(page)
}

async function submitCredentials(page: Page) {
  await page.getByLabel('ID инстанса').fill('1000000001')
  await page.getByPlaceholder('apiTokenInstance').fill(token)
  await page.getByRole('button', { name: 'Подключиться' }).click()
}

async function createChat(page: Page, phone: string) {
  await page.getByRole('button', { name: 'Новый чат' }).click()
  await page.getByLabel('Номер телефона').fill('+' + phone)
  await page.getByRole('button', { name: 'Открыть чат' }).click()
  await expect(page.getByRole('heading', { name: label(phone) })).toBeVisible()
}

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

test('connect, send, receive duplicate notifications, change chats and disconnect', async ({
  page,
}, info) => {
  const mobile = info.project.name === 'mobile'
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const api = await mockGreenApi(page, {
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
  if (mobile) await back.click()
  await page.getByRole('button', { name: /Черновик/ }).click()
  await expect(composer).toHaveValue('Удобно обсудить завтра?')
  if (mobile) await back.click()
  await page.getByRole('button', { name: 'Отключить' }).click()
  await expect(page.getByPlaceholder('apiTokenInstance')).toHaveValue('')
  expect(
    await page.evaluate(() => JSON.stringify([localStorage, sessionStorage])),
  ).not.toContain(token)
  expect(errors).toEqual([])
  await page.screenshot({ path: info.outputPath('login.png') })
  await submitCredentials(page)
  await expect(page.getByText('Здесь пока пусто')).toBeVisible()
  await expect(page.getByRole('log')).toHaveCount(0)
})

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
