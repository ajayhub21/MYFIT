import { lazy, Suspense, useEffect, useRef, useSyncExternalStore } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'
import { useToday } from '../../hooks/useToday'
import { getSaveState, subscribeSaveState } from '../../lib/saveState'
import { followClock } from '../../lib/theme'
import { useApp, useAppDispatch, useAppStore } from '../../state/hooks'
import { daysToClose } from '../../state/plan'
import { routineSlice } from '../../state/slices'
import { OceanBackground } from '../scene/OceanBackground'
import { Icon } from '../ui/Icon'
import { Toaster } from '../ui/Toaster'
import { Header, TabBar } from './Header'
import styles from './Layout.module.css'
import { LiveBar } from './LiveBar'

const Welcome = lazy(() => import('../welcome/Welcome').then((module) => ({ default: module.Welcome })))

export function Layout() {
  const welcomed = useApp((data) => data.settings.welcomed)
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  const visited = useRef(pathname)
  // The workout screen has the whole phone to itself.
  const focused = pathname.startsWith('/session')

  useEffect(() => followClock(), [])
  useCloseDays()

  // Screen readers continue from the top of the new page.
  useEffect(() => {
    if (visited.current === pathname) return
    visited.current = pathname
    mainRef.current?.focus({ preventScroll: true })
  }, [pathname])

  if (!welcomed)
    return (
      <>
        <OceanBackground />
        <main id="main" className={styles.main}>
          <SaveWarning />
          <Suspense>
            <Welcome />
          </Suspense>
        </main>
        <Toaster />
      </>
    )

  return (
    <>
      <a
        href="#main"
        className="skip-link"
        onClick={(event) => {
          event.preventDefault()
          mainRef.current?.focus()
        }}
      >
        Skip to content
      </a>
      <OceanBackground />
      {!focused && <Header />}
      <main ref={mainRef} id="main" tabIndex={-1} className={styles.main}>
        <SaveWarning />
        <Suspense>
          <Outlet />
        </Suspense>
      </main>
      {!focused && (
        <>
          <LiveBar />
          <TabBar />
        </>
      )}
      <Toaster />
      <ScrollRestoration />
    </>
  )
}

/** Keeps a record of what was planned on past days, so later changes to the routine leave them alone. */
function useCloseDays() {
  const today = useToday()
  const store = useAppStore()
  const dispatch = useAppDispatch()
  useEffect(() => {
    const open = daysToClose(store.getState().routine, today)
    if (Object.keys(open).length) dispatch(routineSlice.actions.closeDays(open))
  }, [today, store, dispatch])
}

function SaveWarning() {
  const state = useSyncExternalStore(subscribeSaveState, getSaveState)
  if (state === 'ok') return null
  return (
    <p role="alert" className={styles.warning}>
      <Icon name="warning" size={20} />
      {state === 'failed'
        ? 'Your latest changes could not be saved, because this browser is out of space or blocks storage. Download a backup from the settings menu before closing the app.'
        : 'The saved data could not be read, so the app started fresh. A copy of the old data was kept. If you have a backup, restore it from the settings menu.'}
    </p>
  )
}
