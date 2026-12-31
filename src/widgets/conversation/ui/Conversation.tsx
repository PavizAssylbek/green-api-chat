import { ActionIcon } from '@mantine/core'
import { ArrowLeft, MessagesSquare } from 'lucide-react'
import { useUnit } from 'effector-react'
import { MessageComposer } from '@/features/send-message'
import { chatClosed, phoneLabel, ChatAvatar, type Chat } from '@/entities/chat'
import { MessageHistory } from './MessageHistory'
import styles from './Conversation.module.css'

export function Conversation({ chat }: { chat: Chat | null }) {
  const back = useUnit(chatClosed)
  if (!chat)
    return (
      <section className={styles.empty}>
        <MessagesSquare size={46} strokeWidth={1.4} />
        <h2>Выберите диалог</h2>
        <p>Откройте чат из списка или создайте новый.</p>
      </section>
    )
  return (
    <section key={chat.id} className={styles.chat}>
      <header className={styles.header}>
        <ActionIcon
          className={styles.back}
          onClick={() => back()}
          aria-label="К списку чатов"
          size="lg"
          variant="subtle"
        >
          <ArrowLeft />
        </ActionIcon>
        <ChatAvatar id={chat.id} />
        <div className={styles.contact}>
          <h2>{chat.name ?? phoneLabel(chat.id)}</h2>
          <p>{chat.name ? phoneLabel(chat.id) : 'WhatsApp'}</p>
        </div>
      </header>
      <MessageHistory messages={chat.messages} />
      {chat.pendingSends > 0 && (
        <p role="status" className={styles.progress}>
          Отправка…
        </p>
      )}
      <MessageComposer chat={chat} />
    </section>
  )
}
