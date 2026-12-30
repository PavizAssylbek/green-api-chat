export function phoneLabel(chatId: string) {
  const digits = chatId.split('@')[0] ?? ''
  if (chatId.endsWith('@lid')) return 'WhatsApp · ' + digits
  return (
    '+' + digits.replace(/^(7)(\d{3})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4 $5')
  )
}
export const messageTime = new Intl.DateTimeFormat('ru-RU', {
  hour: '2-digit',
  minute: '2-digit',
})
const fullDate = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export function dayLabel(timestamp: number, today = new Date()) {
  const day = new Date(timestamp).toDateString()
  if (day === today.toDateString()) return 'Сегодня'
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  return day === yesterday.toDateString() ? 'Вчера' : fullDate.format(timestamp)
}
