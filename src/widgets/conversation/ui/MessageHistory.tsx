import { Fragment, memo, useLayoutEffect, useRef } from 'react'
import { dayLabel, type TextMessage } from '@/entities/chat'
import { MessageBubble } from './MessageBubble'
import styles from './Conversation.module.css'

export const MessageHistory = memo(function MessageHistory({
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
        <p className={styles.first}>Здесь появятся новые сообщения</p>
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
