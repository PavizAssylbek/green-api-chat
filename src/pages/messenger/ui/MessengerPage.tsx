import { useEffect, useState } from 'react'
import { Alert } from '@mantine/core'
import { useUnit } from 'effector-react'
import { ChatList } from '@/widgets/chat-list'
import { Conversation } from '@/widgets/conversation'
import { $session } from '@/entities/session'
import { $activeChat, eventReceived } from '@/entities/chat'
import { pollNotifications, type PollProblem } from '../model/poll'
import styles from './MessengerPage.module.css'

export function MessengerPage({ onExit }: { onExit: () => void }) {
  const [session, chat, receive] = useUnit([
    $session,
    $activeChat,
    eventReceived,
  ])
  const [problem, setProblem] = useState<PollProblem | null>(null)

  useEffect(() => {
    if (!session) return
    const controller = new AbortController()
    const signal = AbortSignal.any([session.signal, controller.signal])
    void pollNotifications(session.api, signal, receive, setProblem)
    return () => controller.abort()
  }, [session, receive])

  function disconnect() {
    session?.disconnect()
    onExit()
  }

  return (
    <main className={styles.page}>
      {problem && (
        <Alert
          color={problem.stopped ? 'red' : 'orange'}
          role="alert"
          radius={0}
        >
          {problem.message}{' '}
          {problem.stopped
            ? 'Получение остановлено. Подключитесь заново.'
            : 'Восстанавливаем связь…'}
        </Alert>
      )}
      <div className={styles.layout} data-open={Boolean(chat)}>
        <ChatList onExit={disconnect} />
        <Conversation chat={chat} />
      </div>
    </main>
  )
}
