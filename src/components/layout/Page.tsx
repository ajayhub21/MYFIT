import { type ReactNode, useEffect } from 'react'
import { cx } from '../../lib/cx'
import styles from './Page.module.css'

interface PageProps {
  /** Shown in the browser tab. */
  title: string
  /** The visible heading. Wrap a second part in <span className="muted">. */
  heading?: ReactNode
  /** Buttons beside the heading. */
  action?: ReactNode
  children: ReactNode
  className?: string
}

export function Page({ title, heading = title, action, children, className }: PageProps) {
  useEffect(() => {
    document.title = title === 'Dashboard' ? 'MY FIT' : `${title} | MY FIT`
  }, [title])
  return (
    <div className={cx('container', styles.page)}>
      <header className={styles.header}>
        <h1>{heading}</h1>
        {action}
      </header>
      <div className={className}>{children}</div>
    </div>
  )
}

/** Glass panel. The heading is optional. */
export function Card({ title, action, children, className, id }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section className={cx(styles.card, className)} id={id}>
      {title && (
        <header className={styles.cardHeader}>
          <h2>{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

/** What to show where there is nothing yet. */
export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className={styles.empty}>
      <p>{children}</p>
      {action}
    </div>
  )
}
