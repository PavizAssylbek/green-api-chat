import { useEffect, useState } from 'react'
import { useUnit } from 'effector-react'
import { errorMessage } from '@/shared/api'
import { ChatList } from '@/widgets/chat-list'
import { Conversation } from '@/widgets/conversation'
import { $session } from '@/entities/session'
import { $activeChat, eventReceived, mapWebhook } from '@/entities/chat'
import { pollNotifications, type PollProblem } from '../model/pollNotifications'
import {
  $loadingChats,
  $chatLoadFailed,
  RECENT_CHATS_LIMIT,
} from '../model/recentChats'
import { PollingAlert } from './PollingAlert'
import styles from './MessengerPage.module.css'

export function MessengerPage({ onExit }: { onExit: () => void }) {
  const [session, chat, receive] = useUnit([
    $session,
    $activeChat,
    eventReceived,
  ])
  const [loading, failed] = useUnit([$loadingChats, $chatLoadFailed])
  const [skipping, setSkipping] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [problem, setProblem] = useState<PollProblem | null>(null)

  useEffect(() => {
    if (!session) return
    const controller = new AbortController()
    const signal = AbortSignal.any([session.signal, controller.signal])
    // StrictMode cleans up the trial mount before this microtask runs.
    queueMicrotask(
      () =>
        void pollNotifications(
          session.api,
          signal,
          (event) => receive(mapWebhook(event)),
          setProblem,
        ),
    )
    return () => controller.abort()
  }, [session, receive, attempt])

  function resume() {
    setProblem(null)
    setAttempt((n) => n + 1)
  }

  async function skipMalformed() {
    const receiptId = problem?.malformedReceiptId
    if (!session || !receiptId || skipping) return
    if (
      !confirm(
        'Удалить это уведомление из очереди GREEN-API безвозвратно? Восстановить сообщение будет невозможно.',
      )
    )
      return
    setSkipping(true)
    try {
      await session.api.deleteNotification(receiptId, session.signal)
      if (!session.signal.aborted) resume()
    } catch (error) {
      // The delete may have reached the server. Re-read before offering another skip.
      if (!session.signal.aborted)
        setProblem({ message: errorMessage(error), stopped: true })
    } finally {
      setSkipping(false)
    }
  }

  function disconnect() {
    session?.disconnect()
    onExit()
  }

  return (
    <main className={styles.page}>
      {problem && (
        <PollingAlert
          problem={problem}
          skipping={skipping}
          resume={resume}
          skipMalformed={skipMalformed}
        />
      )}
      <div className={styles.layout} data-open={Boolean(chat)}>
        <ChatList
          onExit={disconnect}
          loading={loading}
          failed={failed}
          limit={RECENT_CHATS_LIMIT}
        />
        <Conversation chat={chat} />
      </div>
    </main>
  )
}
