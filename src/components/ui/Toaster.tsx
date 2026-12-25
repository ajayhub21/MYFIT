import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { getToast, hideToast, subscribeToast } from '../../lib/toast'
import styles from './Toaster.module.css'

/** Shows one message at a time. A popover, so it also appears above open sheets. */
export function Toaster() {
  const toast = useSyncExternalStore(subscribeToast, getToast)
  const ref = useRef<HTMLDivElement>(null)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element || !toast) return
    element.showPopover?.()
    return () => element.hidePopover?.()
  }, [toast])

  useEffect(() => {
    if (!toast || paused) return
    const timer = setTimeout(() => hideToast(toast.id), toast.action ? 7000 : 3500)
    return () => clearTimeout(timer)
  }, [toast, paused])

  return (
    <div ref={ref} popover="manual" className={styles.toast} onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <p role="status">{toast?.message}</p>
      {toast?.action && (
        <button
          type="button"
          onClick={() => {
            toast.action?.run()
            hideToast(toast.id)
          }}
        >
          {toast.action.label}
        </button>
      )}
    </div>
  )
}
