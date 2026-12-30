import { Fragment, memo, useLayoutEffect, useRef } from 'react'
import { ActionIcon } from '@mantine/core'
import { ArrowLeft, MessagesSquare } from 'lucide-react'
import { useUnit } from 'effector-react'
import { MessageComposer } from '@/features/send-message'
import {
  chatClosed,
  phoneLabel,
  dayLabel,
  ChatAvatar,
  type Chat,
  type TextMessage,
} from '@/entities/chat'
import { MessageBubble } from './MessageBubble'
import styles from './Conversation.module.css'

const MessageHistory = memo(function MessageHistory({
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
      {messages.map((message, index) => {
        const previous = messages[index - 1]
        const showDay =
          !previous ||
          new Date(previous.timestamp).toDateString() !==
            new Date(message.timestamp).toDateString()
        return (
          <Fragment key={message.id}>
            {showDay && (
              <span className={styles.date}>{dayLabel(message.timestamp)}</span>
            )}
            <MessageBubble message={message} />
          </Fragment>
        )
      })}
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
        <div>
          <h2>{phoneLabel(chat.id)}</h2>
          <p>WhatsApp</p>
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
