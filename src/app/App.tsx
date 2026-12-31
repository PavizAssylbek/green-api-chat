import { useEffect, useState } from 'react'
import type { Scope } from 'effector'
import { Provider } from 'effector-react'
import { Button, Center, Loader, MantineProvider, Stack } from '@mantine/core'
import '@mantine/core/styles.css'
import './global.css'
import { LoginPage } from '@/pages/login'
import { MessengerPage } from '@/pages/messenger'
import { connect } from '@/entities/session'
import { ApiError, createGreenApi, errorMessage } from '@/shared/api'
import { forgetTab, openTab, readTab, rememberTab } from './tabSession'
import { theme } from './theme'

export function App() {
  const [scope, setScope] = useState<Scope | null>(null)
  const [saved, setSaved] = useState(readTab)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!saved) return
    const controller = new AbortController()
    const snapshot = saved
    let connected = false

    async function restore() {
      try {
        const session = await connect(
          createGreenApi(snapshot.credentials),
          controller,
        )
        if (controller.signal.aborted) return
        setScope(openTab(session, snapshot.credentials, snapshot))
        connected = true
        setSaved(null)
      } catch (cause) {
        if (controller.signal.aborted) return
        setError(errorMessage(cause))
        if (cause instanceof ApiError && cause.retryable) return
        forgetTab()
        setSaved(null)
      }
    }

    queueMicrotask(() => {
      if (!controller.signal.aborted) void restore()
    })
    return () => {
      if (!connected) controller.abort()
    }
  }, [saved])

  return (
    <MantineProvider theme={theme}>
      {scope ? (
        <Provider value={scope}>
          <MessengerPage onExit={() => setScope(null)} />
        </Provider>
      ) : saved ? (
        <Center mih="100dvh">
          {error ? (
            <Stack>
              <p role="alert">{error}</p>
              <Button onClick={() => location.reload()}>Повторить вход</Button>
              <Button
                variant="subtle"
                onClick={() => {
                  forgetTab()
                  setSaved(null)
                  setError('')
                }}
              >
                Отключить
              </Button>
            </Stack>
          ) : (
            <Loader aria-label="Восстанавливаем сессию" />
          )}
        </Center>
      ) : (
        <LoginPage
          initialError={error}
          rememberTab={rememberTab}
          onConnect={(session, credentials) => {
            setError('')
            setScope(openTab(session, credentials))
          }}
        />
      )}
    </MantineProvider>
  )
}
