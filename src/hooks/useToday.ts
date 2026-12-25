import { useSyncExternalStore } from 'react'
import { addDays, type DateKey, fromKey, toKey } from '../lib/dates'

let today = toKey(new Date())
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function check() {
  const now = new Date()
  const key = toKey(now)
  if (key !== today) {
    today = key
    listeners.forEach((listener) => listener())
  }
  clearTimeout(timer)
  const midnight = fromKey(addDays(key, 1)).setHours(0, 0, 1)
  if (listeners.size) timer = setTimeout(check, midnight - now.getTime())
}

function subscribe(listener: () => void) {
  if (!listeners.size) document.addEventListener('visibilitychange', check)
  listeners.add(listener)
  check()
  return () => {
    listeners.delete(listener)
    if (listeners.size) return
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', check)
  }
}

/** Today's date. Moves on at midnight, and when the phone wakes up on a new day. */
export const useToday = (): DateKey => useSyncExternalStore(subscribe, () => today)
