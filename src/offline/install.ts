import { useSyncExternalStore } from 'react'

/** Not in TypeScript's own types yet: Chrome and Edge offer to install the app with this event. */
interface InstallPrompt extends Event {
  prompt(): Promise<unknown>
}

let offer: InstallPrompt | null = null
const listeners = new Set<() => void>()
const change = (next: InstallPrompt | null) => {
  offer = next
  listeners.forEach((listener) => listener())
}

/** Has to run before the browser makes its offer, so at the very start. */
export function watchForInstall(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    change(event as InstallPrompt)
  })
  window.addEventListener('appinstalled', () => change(null))
}

/** iPads say they are Macs, but no Mac has a touch screen. */
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

/** `ask`: the browser can install the app now. `steps`: only by hand, on iPhone and iPad. */
export type InstallWay = 'ask' | 'steps' | null
const wayToInstall = (): InstallWay => (isInstalled() ? null : offer ? 'ask' : isApple() ? 'steps' : null)

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const useInstall = (): InstallWay => useSyncExternalStore(subscribe, wayToInstall)

export async function install(): Promise<void> {
  const prompt = offer
  // An offer works once.
  change(null)
  await prompt?.prompt()
}
