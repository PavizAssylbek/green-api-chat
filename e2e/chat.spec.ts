import { test, expect, type Page } from '@playwright/test'

const first = '77000000001'
const second = '77000000002'
const token = 'test-token-only'

async function login(page: Page) {
  await page.goto('/')
  await page.getByLabel('ID инстанса').fill('1000000001')
  await page.getByPlaceholder('apiTokenInstance').fill(token)
  await page.getByRole('button', { name: 'Подключиться' }).click()
}

async function createChat(page: Page, phone: string) {
  await page.getByRole('button', { name: 'Новый чат' }).click()
  await page.getByLabel('Номер телефона').fill('+' + phone)
  await page.getByRole('button', { name: 'Открыть чат' }).click()
  await expect(page.getByRole('heading', { name: '+' + phone })).toBeVisible()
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
          timestamp: Math.ceil(Date.now() / 1000) + 1,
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
  await composer.fill('Привет! Как связь?')
  await composer.press('Enter')
  await expect.poll(() => deleted).toEqual(['1', '2', '3'])
  expect(sent).toEqual([
    { chatId: first + '@c.us', message: 'Привет! Как связь?' },
  ])
  const history = page.getByRole('log')
  await expect(history.getByRole('article')).toHaveCount(2)
  await expect(history).toContainText('Доставлено')
  await expect(history).toContainText('Привет! Всё работает.')
  const back = page.getByRole('button', { name: 'К списку чатов' })
  if (mobile) await back.click()
  await createChat(page, second)
  await expect(history.getByRole('article')).toHaveCount(0)
  await composer.fill('Удобно обсудить завтра?')
  if (mobile) await back.click()
  await page.getByRole('button', { name: new RegExp(first) }).click()
  await expect(composer).toHaveValue('')
  await expect(history.getByRole('article')).toHaveCount(2)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true)
  await page.screenshot({ path: info.outputPath('chat.png') })
  if (mobile) await back.click()
  await page.getByRole('button', { name: 'Отключить' }).click()
  await expect(page.getByPlaceholder('apiTokenInstance')).toHaveValue('')
  expect(
    await page.evaluate(() => JSON.stringify([localStorage, sessionStorage])),
  ).not.toContain(token)
  expect(errors).toEqual([])
  await page.screenshot({ path: info.outputPath('login.png') })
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
