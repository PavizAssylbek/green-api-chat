import { useRef, useState, type FormEvent } from 'react'
import { ActionIcon, Button, Modal, TextInput } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { Phone, SquarePen } from 'lucide-react'
import { useUnit } from 'effector-react'
import { contactResolved, chatOpened, $chats } from '@/entities/chat'
import { $session } from '@/entities/session'
import { errorMessage } from '@/shared/api'
import { toChatId } from '../model/phone'

export function StartChat() {
  const [opened, { open, close }] = useDisclosure()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef<AbortController | null>(null)
  const [session, chats, select, resolve] = useUnit([
    $session,
    $chats,
    chatOpened,
    contactResolved,
  ])

  function dismiss() {
    pending.current?.abort()
    pending.current = null
    setBusy(false)
    setError('')
    close()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || pending.current) return
    const phoneId = toChatId(
      String(new FormData(event.currentTarget).get('phone')),
    )
    if (!phoneId) return setError('Введите от 8 до 15 цифр с кодом страны.')
    if (chats.some((chat) => chat.id === phoneId && chat.recipientId)) {
      select(phoneId)
      dismiss()
      return
    }
    const controller = new AbortController()
    pending.current = controller
    const signal = AbortSignal.any([session.signal, controller.signal])
    setBusy(true)
    setError('')
    try {
      const recipientId = await session.api.checkWhatsapp(phoneId, signal)
      if (signal.aborted) return
      resolve({ phoneId, recipientId })
      dismiss()
    } catch (error) {
      if (!signal.aborted) {
        pending.current = null
        setBusy(false)
        setError(errorMessage(error))
      }
    }
  }

  return (
    <>
      <ActionIcon
        size="lg"
        variant="light"
        aria-label="Новый чат"
        title="Новый чат"
        onClick={open}
      >
        <SquarePen size={19} />
      </ActionIcon>
      <Modal
        opened={opened}
        onClose={dismiss}
        title="Новый чат"
        centered
        returnFocus={false}
        closeButtonProps={{ 'aria-label': 'Закрыть' }}
      >
        <form onSubmit={submit}>
          <TextInput
            data-autofocus
            label="Номер телефона"
            name="phone"
            type="tel"
            placeholder="+7 700 000 00 00"
            size="md"
            leftSection={<Phone size={17} />}
            disabled={busy}
            onChange={() => setError('')}
            error={error || undefined}
          />
          <Button type="submit" fullWidth mt="lg" size="md" loading={busy}>
            Открыть чат
          </Button>
        </form>
      </Modal>
    </>
  )
}
