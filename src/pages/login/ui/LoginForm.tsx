import { Alert, Anchor, Button, PasswordInput, TextInput } from '@mantine/core'
import { ArrowRight, ArrowUpRight, KeyRound, Hash, Info } from 'lucide-react'
import { useLogin, type LoginProps } from './useLogin'
import { ServerSettings } from './ServerSettings'
import styles from './LoginForm.module.css'

export function LoginForm(props: LoginProps) {
  const { busy, error, submit } = useLogin(props)
  return (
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
      <ServerSettings busy={busy} />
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
          Используйте тестовый инстанс. Чат удаляет обработанные уведомления из
          очереди.
        </p>
      </div>
    </form>
  )
}
