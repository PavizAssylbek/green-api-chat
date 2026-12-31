import { memo } from 'react'
import { Check, CheckCheck, Clock3 } from 'lucide-react'
import { VisuallyHidden } from '@mantine/core'
import {
  messageTime,
  type TextMessage,
  type DeliveryStatus,
} from '@/entities/chat'
import styles from './MessageBubble.module.css'

const errors = {
  failed: 'Не доставлено',
  noAccount: 'На этом номере нет WhatsApp',
  suspended: 'Отправка ограничена на стороне WhatsApp',
}
const progress = {
  queued: { icon: Clock3, label: 'В очереди' },
  sent: { icon: Check, label: 'Отправлено' },
  delivered: { icon: CheckCheck, label: 'Доставлено' },
  read: { icon: CheckCheck, label: 'Прочитано' },
}

function Delivery({ status }: { status: DeliveryStatus }) {
  if (status === 'failed' || status === 'noAccount' || status === 'suspended')
    return <span className={styles.failure}>{errors[status]}</span>
  const { icon: Icon, label } = progress[status]
  return (
    <span title={label} data-status={status}>
      <Icon aria-hidden="true" size={16} />
      <VisuallyHidden>{label}</VisuallyHidden>
    </span>
  )
}

export const MessageBubble = memo(function MessageBubble({
  message,
}: {
  message: TextMessage
}) {
  return (
    <article className={styles.bubble} data-direction={message.direction}>
      <p dir="auto">{message.text}</p>
      <div className={styles.meta}>
        <time dateTime={new Date(message.timestamp).toISOString()}>
          {messageTime.format(message.timestamp)}
        </time>
        {message.status && <Delivery status={message.status} />}
      </div>
    </article>
  )
})
