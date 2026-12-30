import { Avatar } from '@mantine/core'
import { UserRound } from 'lucide-react'

const colors = ['teal', 'indigo', 'orange', 'blue', 'grape', 'pink', 'cyan']
export function ChatAvatar({ id }: { id: string }) {
  const digits = id.split('@')[0] ?? ''
  const color = colors[Number(digits.slice(-3)) % colors.length]
  return (
    <Avatar aria-hidden="true" color={color} radius="xl" size={42}>
      <UserRound size={22} />
    </Avatar>
  )
}
