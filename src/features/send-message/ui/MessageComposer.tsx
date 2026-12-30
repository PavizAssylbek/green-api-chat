import { ActionIcon, Alert, Textarea } from '@mantine/core'
import { SendHorizontal } from 'lucide-react'
import { useUnit } from 'effector-react'
import { type Chat, draftChanged } from '@/entities/chat'
import { messageLimit, sendRequested } from '../model/store'
import styles from './MessageComposer.module.css'

export function MessageComposer({ chat }: { chat: Chat }) {
  const [change, send] = useUnit([draftChanged, sendRequested])
  return (
    <div className={styles.wrapper}>
      {chat.error && (
        <Alert role="alert" color="red" mb="sm">
          {chat.error}
        </Alert>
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
          maxLength={messageLimit}
          readOnly={chat.sending}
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
              send()
            }
          }}
        />
        <ActionIcon
          type="submit"
          size={42}
          aria-label="Отправить"
          loading={chat.sending}
          disabled={!chat.draft.trim()}
          radius="xl"
        >
          <SendHorizontal size={21} />
        </ActionIcon>
      </form>
    </div>
  )
}
