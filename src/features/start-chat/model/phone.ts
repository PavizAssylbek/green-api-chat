export function toChatId(input: string): string | null {
  const normalized = input.trim().replace(/[()\s-]/g, '')
  if (!/^\+?[1-9]\d{7,14}$/.test(normalized)) return null
  return normalized.replace(/^\+/, '') + '@c.us'
}
