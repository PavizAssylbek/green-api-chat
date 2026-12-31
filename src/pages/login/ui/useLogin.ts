import { useEffect, useRef, useState, type FormEvent } from 'react'
import { connect, type Session } from '@/entities/session'
import {
  createGreenApi,
  defaultApiUrl,
  errorMessage,
  type Credentials,
} from '@/shared/api'

export type LoginProps = {
  onConnect: (session: Session, credentials: Credentials) => void
  initialError: string
}

export function useLogin({ onConnect, initialError }: LoginProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(initialError)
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
      const credentials = {
        idInstance: String(fields.get('idInstance') ?? ''),
        apiTokenInstance: String(fields.get('apiTokenInstance') ?? ''),
        apiUrl: String(fields.get('apiUrl') || defaultApiUrl),
      }
      const session = await connect(createGreenApi(credentials), controller)
      pending.current = null
      onConnect(session, credentials)
    } catch (error) {
      if (!controller.signal.aborted) setError(errorMessage(error))
    } finally {
      pending.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return { busy, error, submit }
}
