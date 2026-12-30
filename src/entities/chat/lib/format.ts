export const phoneLabel = (chatId: string) => '+' + chatId.split('@')[0]
export const messageTime = new Intl.DateTimeFormat('ru-RU', {
  hour: '2-digit',
  minute: '2-digit',
})
