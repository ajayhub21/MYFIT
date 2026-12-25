import { exercises } from '../data/exercises'
import { asset } from '../lib/asset'

/** Looks after sw.js, which keeps the app working without internet. Only the built app has it. */
export function startOffline(): void {
  // A part of the app that is loaded later can be gone after an update. A fresh start fixes that.
  window.addEventListener('vite:preloadError', () => {
    const last = Number(sessionStorage.getItem('myfit-restart') ?? 0)
    if (Date.now() - last < 60_000) return
    sessionStorage.setItem('myfit-restart', String(Date.now()))
    location.reload()
  })
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => void register().catch(() => undefined))
}

async function register(): Promise<void> {
  const { serviceWorker } = navigator
  const registration = await serviceWorker.register(asset('sw.js'))
  // An update that was downloaded last time takes over now, while nothing is going on yet.
  if (!registration.waiting || !serviceWorker.controller) return
  serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
  registration.waiting.postMessage('activate')
}

export const worksOffline = (): boolean => Boolean(navigator.serviceWorker?.controller)

/** Every animation, for sun and moon, with its still picture. */
const animations = [...exercises.keys()].flatMap((id) => ['day', 'night'].flatMap((stage) => [`demos/${id}.${stage}.webp`, `demos/${id}.${stage}.still.webp`]))

async function missing(): Promise<string[]> {
  const cache = await caches.open('myfit-files')
  const saved = new Set((await cache.keys()).map(({ url }) => new URL(url).pathname))
  return animations.filter((path) => !saved.has(asset(path)))
}

/** From 0 to 1: how many of the animations are saved on this device. */
export const savedShare = async (): Promise<number> => 1 - (await missing()).length / animations.length

/** Loads every animation once, which makes the worker keep it. */
export async function saveAnimations(onStep: (share: number) => void): Promise<void> {
  const paths = await missing()
  let done = animations.length - paths.length
  const next = async () => {
    for (let path = paths.pop(); path; path = paths.pop()) {
      const response = await fetch(asset(path))
      if (!response.ok) throw new Error('Not all animations could be saved. Check your connection and try again.')
      await response.blob()
      onStep(++done / animations.length)
    }
  }
  await Promise.all([next(), next(), next(), next()])
}
