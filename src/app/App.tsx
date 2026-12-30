import { useState } from 'react'
import { fork, type Scope } from 'effector'
import { Provider } from 'effector-react'
import { MantineProvider } from '@mantine/core'
import '@mantine/core/styles.css'
import './global.css'
import { LoginPage } from '@/pages/login'
import { MessengerPage } from '@/pages/messenger'
import { $session, type Session } from '@/entities/session'

import { theme } from './theme'

export function App() {
  const [scope, setScope] = useState<Scope | null>(null)

  function startSession(session: Session) {
    setScope(fork({ values: [[$session, session]] }))
  }

  return (
    <MantineProvider theme={theme}>
      {scope ? (
        <Provider value={scope}>
          <MessengerPage onExit={() => setScope(null)} />
        </Provider>
      ) : (
        <LoginPage onConnect={startSession} />
      )}
    </MantineProvider>
  )
}
