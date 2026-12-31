import { Alert, Button } from '@mantine/core'
import type { PollProblem } from '../model/pollNotifications'

type Props = {
  problem: PollProblem
  skipping: boolean
  resume: () => void
  skipMalformed: () => void
}
export function PollingAlert({
  problem,
  skipping,
  resume,
  skipMalformed,
}: Props) {
  return (
    <Alert color={problem.stopped ? 'red' : 'orange'} role="alert" radius={0}>
      {problem.message}{' '}
      {problem.stopped ? (
        <>
          {problem.malformedReceiptId && (
            <>
              Пока это событие в начале очереди, новые сообщения не поступят.{' '}
              <Button
                color="red"
                size="xs"
                loading={skipping}
                onClick={skipMalformed}
              >
                Пропустить уведомление
              </Button>{' '}
            </>
          )}
          <Button
            variant="white"
            size="xs"
            disabled={skipping}
            onClick={resume}
          >
            Возобновить получение
          </Button>
        </>
      ) : (
        'Восстанавливаем связь…'
      )}
    </Alert>
  )
}
