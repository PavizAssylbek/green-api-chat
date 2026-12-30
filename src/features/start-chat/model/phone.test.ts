import { expect, it } from 'vitest'
import { toChatId } from './phone'

it('normalizes international WhatsApp numbers', () => {
  expect(toChatId('+7 (700) 123-45-67')).toBe('77001234567@c.us')
  expect(toChatId('447700900123')).toBe('447700900123@c.us')
})
it.each(['', '123', '124+a56789', '0123456789', '1234567890123456'])(
  'rejects invalid phone %s',
  (value) => {
    expect(toChatId(value)).toBeNull()
  },
)
