import type { Page, Route } from '@playwright/test'

type Receipt = { receiptId: number; body: unknown }
type Send = { chatId: string; message: string }
type Options = {
  getChats?: (route: Route) => Promise<void>
  offlineOnce?: boolean
  checkPhone?: (phone: string) => string | null
  send?: (body: Send, queue: Receipt[], route: Route) => Promise<void>
}

// The head of the queue stays in place until the matching receipt is deleted.
export async function mockGreenApi(page: Page, options: Options = {}) {
  const api = {
    queue: [] as Receipt[],
    sent: [] as Send[],
    deleted: [] as number[],
    reads: 0,
    checks: 0,
    chatRequests: [] as string[],
  }
  await page.route('https://**/*', (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.host !== 'api.green-api.com') return route.abort()
    const path = url.pathname.split('/')
    switch (path[2]) {
      case 'getStateInstance':
        return route.fulfill({ json: { stateInstance: 'authorized' } })
      case 'getChats':
        api.chatRequests.push(url.search)
        return options.getChats
          ? options.getChats(route)
          : route.fulfill({ json: [] })
      case 'checkWhatsapp': {
        api.checks++
        const phone = request.postDataJSON().chatId
        const chatId = options.checkPhone ? options.checkPhone(phone) : phone
        return route.fulfill({
          json: { existsWhatsapp: Boolean(chatId), chatId },
        })
      }
      case 'receiveNotification':
        api.reads++
        if (options.offlineOnce && api.reads === 1)
          return route.abort('internetdisconnected')
        return route.fulfill({
          body: JSON.stringify(api.queue[0] ?? null),
          contentType: 'application/json',
        })
      case 'deleteNotification': {
        const id = Number(path.at(-1))
        if (api.queue[0]?.receiptId !== id)
          return route.fulfill({ json: { result: false } })
        api.deleted.push(id)
        api.queue.shift()
        return route.fulfill({ json: { result: true } })
      }
      case 'sendMessage': {
        const body: Send = request.postDataJSON()
        api.sent.push(body)
        if (options.send) return options.send(body, api.queue, route)
        return route.fulfill({ json: { idMessage: 'out-' + api.sent.length } })
      }
      default:
        return route.abort()
    }
  })
  return api
}

export function incomingText(
  chatId: string,
  text: string,
  timestamp = Math.floor(Date.now() / 1000),
) {
  return {
    typeWebhook: 'incomingMessageReceived',
    idMessage: 'in-1',
    timestamp,
    senderData: { chatId },
    messageData: {
      typeMessage: 'textMessage',
      textMessageData: { textMessage: text },
    },
  }
}
