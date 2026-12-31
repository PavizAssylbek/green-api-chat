import { LockKeyhole } from 'lucide-react'
import { LoginForm } from './LoginForm'
import type { LoginProps } from './useLogin'
import styles from './LoginPage.module.css'

export function LoginPage({
  rememberTab,
  ...props
}: LoginProps & { rememberTab: boolean }) {
  return (
    <main className={styles.page}>
      <aside className={styles.art}>
        <div className={styles.brand}>
          <img src="/logo.svg" width="42" height="42" alt="" />
          Green Chat
        </div>
      </aside>
      <section className={styles.panel}>
        <LoginForm {...props} />
        <p className={styles.privacy}>
          <LockKeyhole size={14} />
          {rememberTab
            ? 'Токен и чаты сохраняются во вкладке до отключения'
            : 'Токен хранится только в памяти вкладки'}
        </p>
      </section>
    </main>
  )
}
