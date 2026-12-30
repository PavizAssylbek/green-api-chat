import { useState } from 'react'
import { ActionIcon, Button, Modal, TextInput } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { Phone, SquarePen } from 'lucide-react'
import { useUnit } from 'effector-react'
import { chatOpened } from '@/entities/chat'
import { toChatId } from '../model/phone'

export function StartChat() {
  const [opened, { open, close }] = useDisclosure()
  const [error, setError] = useState(false)
  const openChat = useUnit(chatOpened)

  return (
    <>
      <ActionIcon
        size="lg"
        variant="light"
        aria-label="Новый чат"
        title="Новый чат"
        onClick={() => {
          setError(false)
          open()
        }}
      >
        <SquarePen size={19} />
      </ActionIcon>
      <Modal
        opened={opened}
        onClose={close}
        title="Новый чат"
        centered
        closeButtonProps={{ 'aria-label': 'Закрыть' }}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault()
            const id = toChatId(
              String(new FormData(event.currentTarget).get('phone')),
            )
            if (!id) return setError(true)
            openChat(id)
            close()
          }}
        >
          <TextInput
            data-autofocus
            label="Номер телефона"
            name="phone"
            type="tel"
            placeholder="+7 700 000 00 00"
            size="md"
            leftSection={<Phone size={17} />}
            onChange={() => setError(false)}
            error={error && 'Введите от 8 до 15 цифр с кодом страны.'}
          />
          <Button type="submit" fullWidth mt="lg" size="md">
            Открыть чат
          </Button>
        </form>
      </Modal>
    </>
  )
}
