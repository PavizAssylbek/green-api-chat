import { ActionIcon, Text } from '@mantine/core'
import { MessageSquarePlus, LogOut } from 'lucide-react'
import { useUnit } from 'effector-react'
import { StartChat } from '@/features/start-chat'
import { $activeChatId, $chats } from '@/entities/chat'
import { ChatRow } from './ChatRow'
import styles from './ChatList.module.css'

type Props = {
  onExit: () => void
  limit: number
  loading: boolean
  failed: boolean
}

export function ChatList({ onExit, limit, loading, failed }: Props) {
  const [chats, activeId] = useUnit([$chats, $activeChatId])
  return (
    <aside className={styles.sidebar}>
      <header className={styles.header}>
        <div>
          <h1>Чаты</h1>
          <Text size="sm" c="gray.7" role="status">
            {loading ? 'Загружаем чаты…' : `Последние ${limit} чатов`}
          </Text>
        </div>
        <StartChat />
      </header>
      {failed && (
        <Text role="alert" size="sm" c="red.8" px="lg" pb="sm">
          Не удалось загрузить чаты. Можно открыть диалог по номеру.
        </Text>
      )}
      {!loading && !failed && !chats.length && (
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
