import { expect, it } from 'vitest'
import { mapWebhook } from '../lib/mapWebhook'
import { linkContact } from './contact'
import { applyChatEvent } from './messages'
import type { Inbox } from './types'

const phoneId = '77000000001@c.us'
const recipientId = '99123@lid'
const empty: Inbox = { chats: [], aliases: new Map(), earlyStatuses: new Map() }
const incoming = mapWebhook({
  typeWebhook: 'incomingMessageReceived',
  chatId: recipientId,
  idMessage: 'in',
  text: 'Привет',
  timestamp: 1,
})
const outgoing = mapWebhook({
  typeWebhook: 'outgoingAPIMessageReceived',
  chatId: phoneId,
  idMessage: 'out',
  text: 'Ответ',
  timestamp: 2,
})

it('combines both histories and early delivery statuses after CheckWhatsapp', () => {
  let state = applyChatEvent(empty, incoming, null)
  state = applyChatEvent(state, outgoing, null)
  state = applyChatEvent(
    state,
    mapWebhook({
      typeWebhook: 'outgoingMessageStatus',
      chatId: recipientId,
      idMessage: 'out',
      status: 'read',
    }),
    null,
  )
  state = linkContact(state, { phoneId, recipientId })
  expect(state.earlyStatuses.size).toBe(0)
  expect(state.chats).toMatchObject([
    {
      id: phoneId,
      recipientId,
      unread: 0,
      messages: [
        { id: 'in', chatId: phoneId, timestamp: 1000, direction: 'in' },
        {
          id: 'out',
          chatId: phoneId,
          timestamp: 2000,
          direction: 'out',
          status: 'read',
        },
      ],
    },
  ])
  expect(applyChatEvent(state, incoming, phoneId)).toBe(state)
})

it('keeps the status of a duplicate sent under a different address', () => {
  let state = applyChatEvent(empty, outgoing, null)
  state = applyChatEvent(
    state,
    mapWebhook({
      typeWebhook: 'outgoingMessageReceived',
      chatId: recipientId,
      idMessage: 'out',
      text: 'Ответ',
      timestamp: 2,
    }),
    null,
  )
  state = applyChatEvent(
    state,
    mapWebhook({
      typeWebhook: 'outgoingMessageStatus',
      chatId: recipientId,
      idMessage: 'out',
      status: 'delivered',
    }),
    null,
  )
  expect(linkContact(state, { phoneId, recipientId }).chats).toMatchObject([
    { id: phoneId, messages: [{ status: 'delivered' }] },
  ])
})

it('moves a pending status to the confirmed address before the message arrives', () => {
  const state = applyChatEvent(
    empty,
    { type: 'status', chatId: recipientId, id: 'out', status: 'read' },
    null,
  )
  const linked = linkContact(state, { phoneId, recipientId })
  const result = applyChatEvent(linked, outgoing, phoneId)
  expect(result.chats[0]?.messages[0]?.status).toBe('read')
  expect(result.earlyStatuses.size).toBe(0)
  expect(state.earlyStatuses.size).toBe(1)
})
