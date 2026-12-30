import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  Alert,
  Anchor,
  Button,
  Collapse,
  PasswordInput,
  TextInput,
  UnstyledButton,
} from '@mantine/core'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  KeyRound,
  LockKeyhole,
  Hash,
  Info,
  SlidersHorizontal,
} from 'lucide-react'
import { connect, type Session } from '@/entities/session'
import { createGreenApi, defaultApiUrl, errorMessage } from '@/shared/api'
import styles from './LoginPage.module.css'

export function LoginPage({
  onConnect,
}: {
  onConnect: (session: Session) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef<AbortController | null>(null)

  useEffect(() => () => pending.current?.abort(), [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current) return
    const fields = new FormData(event.currentTarget)
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    setError('')
    try {
      const api = createGreenApi({
        idInstance: String(fields.get('idInstance') ?? ''),
        apiTokenInstance: String(fields.get('apiTokenInstance') ?? ''),
        apiUrl: String(fields.get('apiUrl') || defaultApiUrl),
      })
      const session = await connect(api, controller)
      pending.current = null
      onConnect(session)
    } catch (error) {
      if (!controller.signal.aborted) setError(errorMessage(error))
    } finally {
      pending.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return (
    <main className={styles.page}>
      <aside className={styles.art}>
        <div className={styles.brand}>
          <img src="/logo.svg" width="42" height="42" alt="" />
          Green Chat
        </div>
      </aside>
      <section className={styles.panel}>
        <form onSubmit={submit} className={styles.form} autoComplete="off">
          <h1>Войти в чат</h1>
          <p className={styles.subtitle}>
            Для подключения WhatsApp введите данные из{' '}
            <Anchor
              href="https://console.green-api.com/"
              target="_blank"
              rel="noreferrer"
              fw={600}
              inherit
            >
              кабинета GREEN-API
              <ArrowUpRight size={16} />
            </Anchor>
          </p>
          <TextInput
            label="ID инстанса"
            name="idInstance"
            placeholder="idInstance"
            size="md"
            inputMode="numeric"
            required
            withAsterisk={false}
            disabled={busy}
            leftSection={<Hash size={18} />}
          />
          <PasswordInput
            label="Токен доступа"
            name="apiTokenInstance"
            placeholder="apiTokenInstance"
            size="md"
            required
            withAsterisk={false}
            disabled={busy}
            autoComplete="off"
            leftSection={<KeyRound size={18} />}
            visibilityToggleButtonProps={{
              'aria-label': 'Показать или скрыть токен',
            }}
          />
          <div>
            <UnstyledButton
              type="button"
              className={styles.advanced}
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              <SlidersHorizontal size={16} />
              Настройки сервера
              <ChevronDown size={16} />
            </UnstyledButton>
            <Collapse in={expanded}>
              <TextInput
                mt="sm"
                label="Адрес сервера"
                name="apiUrl"
                defaultValue={defaultApiUrl}
                disabled={busy}
                description="Значение apiUrl из кабинета GREEN-API"
              />
            </Collapse>
          </div>
          {error && (
            <Alert role="alert" color="red">
              {error}
            </Alert>
          )}
          <Button
            type="submit"
            size="md"
            h={50}
            loading={busy}
            rightSection={<ArrowRight size={19} />}
          >
            Подключиться
          </Button>
          <div className={styles.hint}>
            <Info size={18} />
            <p>
              Используйте тестовый инстанс. Чат удаляет обработанные уведомления
              из очереди.
            </p>
          </div>
        </form>
        <p className={styles.privacy}>
          <LockKeyhole size={14} />
          Токен хранится только в памяти вкладки
        </p>
      </section>
    </main>
  )
}
