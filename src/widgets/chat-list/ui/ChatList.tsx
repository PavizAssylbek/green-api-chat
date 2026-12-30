import { memo } from 'react'
import { ActionIcon, Badge, UnstyledButton } from '@mantine/core'
import { MessageSquarePlus, LogOut } from 'lucide-react'
import { useUnit } from 'effector-react'
import { StartChat } from '@/features/start-chat'
import {
  $activeChatId,
  $chats,
  chatOpened,
  ChatAvatar,
  phoneLabel,
  messageTime,
  type Chat,
} from '@/entities/chat'
import styles from './ChatList.module.css'

const ChatRow = memo(function ChatRow({
  chat,
  selected,
}: {
  chat: Chat
  selected: boolean
}) {
  const select = useUnit(chatOpened)
  const last = chat.messages.at(-1)
  const draft = chat.draft && !chat.sending
  return (
    <UnstyledButton
      onClick={() => select(chat.id)}
      className={styles.row}
      aria-pressed={selected}
    >
      <ChatAvatar id={chat.id} />
      <div className={styles.preview}>
        <strong>{phoneLabel(chat.id)}</strong>
        <span>
          {draft ? (
            <>
              <b>Черновик</b> {chat.draft}
            </>
          ) : (
            (last?.text ?? 'Новый чат')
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

export function ChatList({ onExit }: { onExit: () => void }) {
  const [chats, activeId] = useUnit([$chats, $activeChatId])
  return (
    <aside className={styles.sidebar}>
      <header className={styles.header}>
        <h1>Чаты</h1>
        <StartChat />
      </header>
      {!chats.length && (
        <div className={styles.empty}>
          <MessageSquarePlus size={33} strokeWidth={1.5} />
          <h2>Здесь пока пусто</h2>
          <p>Нажмите «Новый чат» и введите номер собеседника.</p>
        </div>
      )}
      <nav className={styles.list} aria-label="Диалоги">
        {chats.map((chat) => (
          <ChatRow key={chat.id} chat={chat} selected={chat.id === activeId} />
        ))}
      </nav>
      <footer className={styles.footer}>
        <img src="/logo.svg" width="32" alt="" />
        Green Chat
        <ActionIcon
          ml="auto"
          variant="subtle"
          color="gray"
          size="lg"
          onClick={onExit}
          aria-label="Отключить"
          title="Отключить"
        >
          <LogOut size={19} />
        </ActionIcon>
      </footer>
    </aside>
  )
}
