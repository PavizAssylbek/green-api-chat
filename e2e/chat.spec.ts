import { test, expect, type Page, type Route } from '@playwright/test'

const first = '77000000001'
const second = '77000000002'
const token = 'test-token-only'

function label(phone: string) {
  return '+7 700 000 00 ' + phone.slice(-2)
}
function checkPhone(route: Route) {
  const phoneId = route.request().postDataJSON().chatId
  return route.fulfill({ json: { existsWhatsapp: true, chatId: phoneId } })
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
  const queue: unknown[] = []
  const deleted: string[] = []
  const sent: unknown[] = []

  await page.route(
    (url) => url.protocol === 'https:',
    async (route) => {
      const request = route.request()
      const url = new URL(request.url())
      const method = url.pathname.split('/')[2]
      if (url.host !== 'api.green-api.com') return route.abort()
      if (method === 'checkWhatsapp') return checkPhone(route)
      if (method === 'getStateInstance')
        return route.fulfill({ json: { stateInstance: 'authorized' } })
      if (method === 'receiveNotification')
        return route.fulfill({
          body: JSON.stringify(queue[0] ?? null),
          contentType: 'application/json',
        })
      if (method === 'deleteNotification') {
        deleted.push(url.pathname.split('/').at(-1)!)
        queue.shift()
        return route.fulfill({ json: { result: true } })
      }
      if (method === 'sendMessage') {
        const body = request.postDataJSON()
        sent.push(body)
        const incoming = {
          typeWebhook: 'incomingMessageReceived',
          idMessage: 'in-1',
          timestamp: Math.floor(Date.now() / 1000),
          senderData: { chatId: body.chatId },
          messageData: {
            typeMessage: 'textMessage',
            textMessageData: { textMessage: 'Привет! Всё работает.' },
          },
        }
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
      }
      return route.abort()
    },
  )

  await login(page)
  await expect(page.getByText('Здесь пока пусто')).toBeVisible()
  await createChat(page, first)
  const composer = page.getByLabel('Сообщение', { exact: true })
  await expect(composer).toBeFocused()
  await composer.fill('Привет! Как связь?')
  await composer.press('Enter')
  await expect.poll(() => deleted).toEqual(['1', '2', '3'])
  expect(sent).toEqual([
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
  let reads = 0
  let sends = 0
  await page.route(
    (url) => url.protocol === 'https:',
    (route) => {
      const method = new URL(route.request().url()).pathname.split('/')[2]
      switch (method) {
        case 'checkWhatsapp':
          return checkPhone(route)
        case 'getStateInstance':
          return route.fulfill({ json: { stateInstance: 'authorized' } })
        case 'receiveNotification':
          reads++
          if (reads === 1) return route.abort('internetdisconnected')
          return route.fulfill({
            body: 'null',
            contentType: 'application/json',
          })
        case 'sendMessage':
          sends++
          return route.abort('connectionreset')
        default:
          return route.abort()
      }
    },
  )
  await login(page)
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('Восстанавливаем связь')
  await expect(alert).toHaveCount(0)
  expect(reads).toBeGreaterThan(1)
  await createChat(page, first)
  const composer = page.getByLabel('Сообщение', { exact: true })
  await composer.fill('Проверка связи')
  await page.getByRole('button', { name: 'Отправить' }).click()
  await expect(alert).toContainText('проверьте доставку')
  await expect(composer).toHaveValue('Проверка связи')
  const readsAfterFailure = reads
  await expect.poll(() => reads).toBeGreaterThan(readsAfterFailure)
  expect(sends).toBe(1)
})

test('resolves a private contact and combines quotes and statuses across both IDs', async ({
  page,
}) => {
  const lid = '910000001@lid'
  const queue: unknown[] = []
  let destination = ''
  let checks = 0
  await page.route('https://**/*', (route) => {
    const request = route.request()
    switch (new URL(request.url()).pathname.split('/')[2]) {
      case 'getStateInstance':
        return route.fulfill({ json: { stateInstance: 'authorized' } })
      case 'checkWhatsapp':
        checks++
        return route.fulfill({
          json:
            checks === 1
              ? { existsWhatsapp: false }
              : { existsWhatsapp: true, chatId: lid },
        })
      case 'receiveNotification':
        return route.fulfill({
          body: JSON.stringify(queue[0] ?? null),
          contentType: 'application/json',
        })
      case 'deleteNotification':
        queue.shift()
        return route.fulfill({ json: { result: true } })
      case 'sendMessage': {
        destination = request.postDataJSON().chatId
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
      }
      default:
        return route.abort()
    }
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
  await expect.poll(() => queue.length).toBe(0)
  await expect(log.getByRole('article')).toHaveCount(2)
  await expect(log).not.toContainText('Старый текст')
  expect(destination).toBe(lid)
  const back = page.getByRole('button', { name: 'К списку чатов' })
  if (await back.isVisible()) await back.click()
  await createChat(page, first)
  expect(checks).toBe(2)
  await expect(log.getByRole('article')).toHaveCount(2)
})

test('pauses a malformed queue and resumes only on user action', async ({
  page,
}) => {
  let reads = 0
  let deletes = 0
  await page.route('https://**/*', (route) => {
    switch (new URL(route.request().url()).pathname.split('/')[2]) {
      case 'getStateInstance':
        return route.fulfill({ json: { stateInstance: 'authorized' } })
      case 'receiveNotification':
        if (++reads === 1)
          return route.fulfill({
            json: {
              receiptId: 8,
              body: { typeWebhook: 'incomingMessageReceived' },
            },
          })
        return route.fulfill({ body: 'null', contentType: 'application/json' })
      case 'deleteNotification':
        deletes++
    }
    return route.abort()
  })
  await login(page)
  await expect(page.getByRole('alert')).toContainText('осталось в очереди')
  expect(reads).toBe(1)
  await page.getByRole('button', { name: 'Возобновить получение' }).click()
  await expect.poll(() => reads).toBeGreaterThan(1)
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(deletes).toBe(0)
})
