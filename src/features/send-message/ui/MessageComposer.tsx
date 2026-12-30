import { ActionIcon, Alert, Textarea, Text } from '@mantine/core'
import { SendHorizontal } from 'lucide-react'
import { useUnit } from 'effector-react'
import { type Chat, draftChanged } from '@/entities/chat'
import { messageLimit, sendRequested, canSendMessage } from '../model/store'
import styles from './MessageComposer.module.css'

export function MessageComposer({ chat }: { chat: Chat }) {
  const [change, send] = useUnit([draftChanged, sendRequested])
  const count = chat.draft.length
  const overLimit = count > messageLimit
  return (
    <div className={styles.wrapper}>
      {chat.error && (
        <Alert role="alert" color="red" mb="sm">
          {chat.error}
        </Alert>
      )}
      {count >= messageLimit * 0.9 && (
        <Text
          size="xs"
          c={overLimit ? 'red' : 'dimmed'}
          role={overLimit ? 'alert' : 'status'}
        >
          {overLimit ? 'Сократите сообщение. ' : ''}
          {count} / {messageLimit}
        </Text>
      )}
      <form
        className={styles.composer}
        onSubmit={(event) => {
          event.preventDefault()
          send()
        }}
      >
        <Textarea
          aria-label="Сообщение"
          placeholder="Напишите сообщение…"
          radius="xl"
          autosize
          maxRows={5}
          size="md"
          value={chat.draft}
          autoFocus
          aria-invalid={overLimit}
          readOnly={chat.pendingSends > 0}
          onChange={(event) =>
            change({ chatId: chat.id, text: event.currentTarget.value })
          }
          onKeyDown={(event) => {
            if (
              event.key === 'Enter' &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault()
              if (!event.repeat) send()
            }
          }}
        />
        <ActionIcon
          type="submit"
          size={42}
          aria-label="Отправить"
          loading={chat.pendingSends > 0}
          disabled={!canSendMessage(chat)}
          radius="xl"
        >
          <SendHorizontal size={21} />
        </ActionIcon>
      </form>
    </div>
  )
}
