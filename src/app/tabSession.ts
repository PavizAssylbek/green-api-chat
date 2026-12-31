import { fork, scopeBind } from 'effector'
import { messengerStarted } from '@/pages/messenger'
import { $session, type Session } from '@/entities/session'
import { $activeChatId, $inbox } from '@/entities/chat'
import type { Credentials } from '@/shared/api'
import { parseSnapshot, type SavedSession } from './sessionSnapshot'

const key = 'green-chat.session.v1'
export const rememberTab = ['localhost', '127.0.0.1', '[::1]'].includes(
  location.hostname,
)

export function forgetTab() {
  try {
    sessionStorage.removeItem(key)
  } catch {
    // Storage may be disabled by the browser.
  }
}

export function readTab(): SavedSession | null {
  if (!rememberTab) return null
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    return parseSnapshot(raw)
  } catch {
    forgetTab()
    return null
  }
}

export function openTab(
  session: Session,
  credentials: Credentials,
  saved?: SavedSession,
) {
  const scope = fork({
    values: [
      [$session, session],
      [$inbox, saved?.inbox ?? $inbox.defaultState],
      [$activeChatId, saved?.activeId ?? null],
    ],
  })
  // A single request per scope, independent of React mounts and polling retries.
  scopeBind(messengerStarted, { scope })(session)
  if (!rememberTab) return scope

  function save() {
    const { chats, aliases, earlyStatuses } = scope.getState($inbox)
    try {
      sessionStorage.setItem(
        key,
        JSON.stringify({
          credentials,
          activeId: scope.getState($activeChatId),
          chats,
          aliases: [...aliases],
          earlyStatuses: [...earlyStatuses],
        }),
      )
    } catch {
      // Never restore an older snapshot if storage is full.
      forgetTab()
    }
  }
  // Capture the latest draft on reload without serializing every keystroke.
  forgetTab()
  addEventListener('pagehide', save, { signal: session.signal })
  session.signal.addEventListener('abort', forgetTab, { once: true })
  return scope
}
