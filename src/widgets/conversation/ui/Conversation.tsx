import { memo, useLayoutEffect, useRef } from 'react'
import { ActionIcon, Avatar } from '@mantine/core'
import { ArrowLeft, MessagesSquare } from 'lucide-react'
import { useUnit } from 'effector-react'
import { MessageComposer } from '@/features/send-message'
import { chatClosed, phoneLabel, messageTime, type Chat } from '@/entities/chat'
import type { DeliveryStatus, TextMessage } from '@/shared/api'
import styles from './Conversation.module.css'

const statusLabels: Record<DeliveryStatus, string> = {
  queued: 'В очереди',
  sent: 'Отправлено',
  delivered: 'Доставлено',
  read: 'Прочитано',
  failed: 'Не доставлено',
}

function Bubble({ message }: { message: TextMessage }) {
  return (
    <article className={styles.bubble} data-direction={message.direction}>
      <p dir="auto">{message.text}</p>
      <div className={styles.meta}>
        <time dateTime={new Date(message.timestamp).toISOString()}>
          {messageTime.format(message.timestamp)}
        </time>
        {message.status && (
          <span data-status={message.status}>
            {statusLabels[message.status]}
          </span>
        )}
      </div>
    </article>
  )
}

const History = memo(function History({
  messages,
}: {
  messages: TextMessage[]
}) {
  const list = useRef<HTMLDivElement>(null)
  const pinned = useRef(true)
  const last = messages.at(-1)
  useLayoutEffect(() => {
    const element = list.current
    if (element && (pinned.current || last?.direction === 'out'))
      element.scrollTop = element.scrollHeight
  }, [last?.id, last?.direction])
  return (
    <div
      className={styles.history}
      role="log"
      aria-label="История сообщений"
      ref={list}
      onScroll={(event) => {
        const { scrollTop, scrollHeight, clientHeight } = event.currentTarget
        pinned.current = scrollHeight - scrollTop - clientHeight < 60
      }}
    >
      {!messages.length && (
        <p className={styles.first}>Напишите первое сообщение</p>
      )}
      {messages.map((message) => (
        <Bubble key={message.id} message={message} />
      ))}
    </div>
  )
})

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
    <section className={styles.chat}>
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
        <Avatar radius="xl" color="pine" />
        <div>
          <h2>{phoneLabel(chat.id)}</h2>
          <p>WhatsApp</p>
        </div>
      </header>
      <History key={chat.id} messages={chat.messages} />
      <MessageComposer chat={chat} />
    </section>
  )
}
