import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router'
import { cx } from '../../lib/cx'
import { toggleTheme, useTheme } from '../../lib/theme'
import { SettingsMenu } from '../settings/SettingsMenu'
import { Icon } from '../ui/Icon'
import styles from './Header.module.css'
import { pages } from './pages'

function ThemeToggle() {
  const next = useTheme() === 'dark' ? 'sun' : 'moon'
  const label = next === 'sun' ? 'Switch to day' : 'Switch to night'
  return (
    <button type="button" className={styles.iconButton} onClick={toggleTheme} aria-label={label} title={label}>
      <Icon name={next} size={20} />
    </button>
  )
}

export function Header() {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className={cx(styles.header, scrolled && styles.scrolled)}>
      <div className={`container ${styles.inner}`}>
        <Link to="/" className={styles.brand}>
          <span className={styles.mark} aria-hidden="true">
            M
          </span>
          MYFIT
        </Link>
        <nav aria-label="Main" className={styles.nav}>
          <ul>
            {pages.map(({ to, label }) => (
              <li key={to}>
                <NavLink to={to} end={to === '/'} className={styles.link}>
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.actions}>
          <ThemeToggle />
          <SettingsMenu className={styles.iconButton} />
        </div>
      </div>
    </header>
  )
}

/** Bottom bar on phones, within reach of a thumb. */
export function TabBar() {
  return (
    <nav aria-label="Main" className={styles.tabs}>
      <ul>
        {pages.map(({ to, label, icon }) => (
          <li key={to}>
            <NavLink to={to} end={to === '/'} className={styles.tab}>
              <span className={styles.tabIcon}>
                <Icon name={icon} size={22} />
              </span>
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
