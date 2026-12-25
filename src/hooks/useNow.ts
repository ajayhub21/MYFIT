import { useSyncExternalStore } from 'react'

const eachSecond = (listener: () => void) => {
  const timer = setInterval(listener, 250)
  return () => clearInterval(timer)
}

/** The current time in whole seconds (as milliseconds), for running clocks. */
export const useNow = (): number => useSyncExternalStore(eachSecond, () => Math.floor(Date.now() / 1000) * 1000)
