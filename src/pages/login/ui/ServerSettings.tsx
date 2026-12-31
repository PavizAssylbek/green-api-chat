import { useState } from 'react'
import { Collapse, TextInput, UnstyledButton } from '@mantine/core'
import { ChevronDown, SlidersHorizontal } from 'lucide-react'
import { defaultApiUrl } from '@/shared/api'
import styles from './LoginForm.module.css'

export function ServerSettings({ busy }: { busy: boolean }) {
  const [expanded, setExpanded] = useState(false)
  return (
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
  )
}
