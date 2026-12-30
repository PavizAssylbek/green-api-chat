import { it, expect } from 'vitest'
import { dayLabel, phoneLabel } from './format'

it('uses local calendar dates across the new year', () => {
  const today = new Date(2026, 0, 1, 1)
  expect(dayLabel(today.getTime(), today)).toBe('Сегодня')
  expect(dayLabel(new Date(2025, 11, 31, 23).getTime(), today)).toBe('Вчера')
  expect(dayLabel(new Date(2025, 11, 30).getTime(), today)).toContain(
    '30 декабря 2025',
  )
})
it('keeps private identifiers distinct from phone numbers', () => {
  expect(phoneLabel('77000000001@c.us')).toBe('+7 700 000 00 01')
  expect(phoneLabel('99123@lid')).toBe('WhatsApp · 99123')
})
