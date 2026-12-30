import { useRef, useState, type FormEvent } from 'react'
import { ActionIcon, Button, Modal, TextInput } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { Phone, SquarePen } from 'lucide-react'
import { useUnit } from 'effector-react'
import { errorMessage } from '@/shared/api'
import { openChatFx } from '../model/openChat'

export function StartChat() {
  const [opened, { open, close }] = useDisclosure()
  const [error, setError] = useState('')
  const [openChat, busy] = useUnit([openChatFx, openChatFx.pending])
  const pending = useRef<AbortController | null>(null)

  function dismiss() {
    pending.current?.abort()
    pending.current = null
    setError('')
    close()
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current) return
    const phone = String(new FormData(event.currentTarget).get('phone'))
    const controller = new AbortController()
    pending.current = controller
    setError('')
    try {
      await openChat({ phone, signal: controller.signal })
      if (!controller.signal.aborted) dismiss()
    } catch (error) {
      if (controller.signal.aborted) return
      pending.current = null
      setError(errorMessage(error))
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
