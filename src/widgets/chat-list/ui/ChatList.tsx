import { ActionIcon, Avatar, Badge, UnstyledButton } from '@mantine/core'
import { MessageSquarePlus, LogOut } from 'lucide-react'
import { useUnit } from 'effector-react'
import { StartChat } from '@/features/start-chat'
import {
  $activeChat,
  $chats,
  chatOpened,
  phoneLabel,
  messageTime,
} from '@/entities/chat'
import styles from './ChatList.module.css'

export function ChatList({ onExit }: { onExit: () => void }) {
  const [chats, active, select] = useUnit([$chats, $activeChat, chatOpened])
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
        {chats.map((chat) => {
          const last = chat.messages.at(-1)
          const draft = chat.draft && !chat.sending
          return (
            <UnstyledButton
              key={chat.id}
              onClick={() => select(chat.id)}
              className={styles.row}
              aria-pressed={chat.id === active?.id}
            >
              <Avatar color="pine" radius="xl" size={44} />
              <div className={styles.preview}>
                <strong>{phoneLabel(chat.id)}</strong>
                <span>
                  {draft
                    ? 'Черновик: ' + chat.draft
                    : (last?.text ?? 'Новый чат')}
                </span>
              </div>
              <div className={styles.meta}>
                {last && <time>{messageTime.format(last.timestamp)}</time>}
                {chat.unread > 0 && <Badge size="sm">{chat.unread}</Badge>}
              </div>
            </UnstyledButton>
          )
        })}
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
