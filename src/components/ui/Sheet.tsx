import { type PointerEvent, type ReactNode, useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { cx } from '../../lib/cx'
import { holdOcean } from '../../lib/oceanHold'
import { Icon } from './Icon'
import styles from './Sheet.module.css'

interface SheetProps {
  title: ReactNode
  /** Called once the sheet has finished closing. Unmount it here. */
  onClose: () => void
  children: ReactNode
  /** Actions that stay in reach at the bottom. Gets a function that closes the sheet. */
  footer?: ReactNode | ((close: () => void) => ReactNode)
  size?: 'sm' | 'md' | 'lg'
  /** Keeps the full height while the content changes, as in a search. */
  tall?: boolean
}

const Footer = ({ children, close }: { children: SheetProps['footer']; close: () => void }) => <footer className={styles.footer}>{typeof children === 'function' ? children(close) : children}</footer>

/**
 * Panel on a native <dialog>: slides up from the bottom on phones and sits in the middle on larger
 * screens. The browser takes care of focus, Escape and the phone's Back button.
 */
export function Sheet({ title, onClose, children, footer, size = 'md', tall }: SheetProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const drag = useRef<{ y: number; at: number } | null>(null)
  const titleId = useId()

  useEffect(() => holdOcean(), [])

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  const close = () => dialogRef.current?.close()

  const onClosed = async () => {
    const dialog = dialogRef.current
    if (!dialog || dialog.open) return
    await Promise.allSettled(dialog.getAnimations?.().map((animation) => animation.finished) ?? [])
    onClose()
  }

  // Drag the top bar down to close, as in phone apps.
  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'mouse' || (event.target as Element).closest('button')) return
    drag.current = { y: event.clientY, at: event.timeStamp }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (!drag.current) return
    dialogRef.current?.style.setProperty('--drag', `${Math.max(0, event.clientY - drag.current.y)}px`)
  }
  const onPointerEnd = (event: PointerEvent<HTMLElement>) => {
    if (!drag.current) return
    const distance = event.clientY - drag.current.y
    const speed = distance / Math.max(event.timeStamp - drag.current.at, 1)
    drag.current = null
    if (event.type === 'pointerup' && (distance > 120 || (distance > 30 && speed > 0.6))) close()
    else dialogRef.current?.style.removeProperty('--drag')
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      className={cx(styles.sheet, styles[size], tall && styles.tall)}
      aria-labelledby={titleId}
      onClose={(event) => event.target === event.currentTarget && void onClosed()}
      onClick={(event) => event.target === event.currentTarget && close()}
    >
      <div className={styles.panel}>
        <header className={styles.top} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          <button type="button" className={styles.close} onClick={close} aria-label="Close">
            <Icon name="close" size={20} />
          </button>
        </header>
        <div className={styles.body}>{children}</div>
        {footer && <Footer close={close}>{footer}</Footer>}
      </div>
    </dialog>,
    document.body,
  )
}
