import { type KeyboardEvent, type ReactNode, useId, useRef } from 'react'
import { cx } from '../../lib/cx'
import { Icon, type IconName } from './Icon'
import styles from './Menu.module.css'

export interface MenuItem {
  label: string
  icon: IconName
  onSelect: () => void
  danger?: boolean
}

interface MenuProps {
  /** What the menu is for, read out by screen readers. */
  label: string
  items: (MenuItem | false | null | undefined)[]
  /** Content of the button. Three dots when left out. */
  children?: ReactNode
  className?: string
}

const ROW = 46

export function Menu({ label, items, children, className }: MenuProps) {
  const id = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const shown = items.filter((item): item is MenuItem => Boolean(item))

  // Opens under the button, or above it when there is no room. The size is known from the rows.
  const place = () => {
    const [button, list] = [buttonRef.current, listRef.current]
    if (!button || !list) return
    const rect = button.getBoundingClientRect()
    const height = shown.length * ROW + 14
    const below = rect.bottom + 6 + height < window.innerHeight
    list.style.top = `${below ? rect.bottom + 6 : Math.max(8, rect.top - 6 - height)}px`
    list.style.right = `${Math.max(8, document.documentElement.clientWidth - rect.right)}px`
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const buttons = [...event.currentTarget.querySelectorAll('button')]
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: buttons.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    buttons.at(next % buttons.length)?.focus()
  }

  return (
    <>
      <button ref={buttonRef} type="button" className={cx(!children && styles.dots, className)} popoverTarget={id} aria-label={label} title={children ? undefined : label} aria-haspopup="menu">
        {children ?? <Icon name="more" size={20} />}
      </button>
      <div
        ref={listRef}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        className={styles.menu}
        onBeforeToggle={(event) => event.newState === 'open' && place()}
        onToggle={(event) => event.newState === 'open' && listRef.current?.querySelector('button')?.focus()}
        onKeyDown={onKeyDown}
      >
        {shown.map((item) => (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            className={cx(styles.item, item.danger && styles.danger)}
            onClick={() => {
              listRef.current?.hidePopover()
              item.onSelect()
            }}
          >
            <Icon name={item.icon} size={18} />
            {item.label}
          </button>
        ))}
      </div>
    </>
  )
}
