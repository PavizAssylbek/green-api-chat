import { memo } from 'react'
import { Badge, UnstyledButton } from '@mantine/core'
import { useUnit } from 'effector-react'
import {
  chatOpened,
  ChatAvatar,
  phoneLabel,
  messageTime,
  type Chat,
} from '@/entities/chat'
import styles from './ChatList.module.css'

export const ChatRow = memo(function ChatRow({
  chat,
  selected,
}: {
  chat: Chat
  selected: boolean
}) {
  const select = useUnit(chatOpened)
  const last = chat.messages.at(-1)
  const draft = chat.draft
  const preview =
    last?.text ?? (chat.imported ? 'История не загружена' : 'Новый чат')
  return (
    <UnstyledButton
      onClick={() => select(chat.id)}
      className={styles.row}
      aria-pressed={selected}
    >
      <ChatAvatar id={chat.id} />
      <div className={styles.preview}>
        <strong>{chat.name ?? phoneLabel(chat.id)}</strong>
        <span>
          {draft ? (
            <>
              <b>Черновик</b> {draft}
            </>
          ) : (
            preview
          )}
        </span>
      </div>
      <div className={styles.meta}>
        {last && <time>{messageTime.format(last.timestamp)}</time>}
        {chat.unread > 0 && <Badge size="sm">{chat.unread}</Badge>}
      </div>
    </UnstyledButton>
  )
})
