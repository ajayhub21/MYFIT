/**
 * Keeps MYFIT working without internet. scripts/vite/offline.ts fills in the lists of files and
 * their check sums, and writes this as sw.js.
 *
 * The app itself is saved right away, so it always opens. Animations, the 3D athlete and the body
 * tracker are bigger: they are saved the first time they are used.
 */
const APP = '__APP__'
const MEDIA = '__MEDIA__'
const APP_CACHE = 'myfit-app-__VERSION__'
const MEDIA_CACHE = 'myfit-files'

const base = new URL(self.registration.scope).pathname
/** The check sum in the address means a changed file is never mistaken for the old one. */
const keyOf = (path, sum) => new URL(`${base}${path}?v=${sum}`, self.location.origin).href

async function sumOf(content) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', content))
  return [...digest.subarray(0, 5)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

self.addEventListener('install', (event) => {
  const save = async ([path, sum]) => {
    const cache = await caches.open(APP_CACHE)
    const key = keyOf(path, sum)
    const known = await caches.match(key)
    if (known) return cache.put(key, known)
    const response = await fetch(base + path, { cache: 'no-cache' })
    // Right after an update, a server can still hand out an old file. Then this fails and is tried again later.
    if (!response.ok || (await sumOf(await response.clone().arrayBuffer())) !== sum) throw new Error(`${path} is not the expected version`)
    return cache.put(key, response)
  }
  event.waitUntil(Promise.all(Object.entries(APP).map(save)))
})

self.addEventListener('activate', (event) => {
  const tidy = async () => {
    for (const name of await caches.keys()) if (name.startsWith('myfit-app-') && name !== APP_CACHE) await caches.delete(name)
    const cache = await caches.open(MEDIA_CACHE)
    const current = new Set(Object.entries(MEDIA).map(([path, sum]) => keyOf(path, sum)))
    for (const request of await cache.keys()) if (!current.has(request.url)) await cache.delete(request)
    await self.clients.claim()
  }
  event.waitUntil(tidy())
})

self.addEventListener('message', (event) => {
  if (event.data === 'activate') void self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const { origin, pathname } = new URL(request.url)
  if (request.method !== 'GET' || origin !== self.location.origin || !pathname.startsWith(base)) return
  const path = pathname.slice(base.length) || 'index.html'

  const answer = async (cacheName, sum, keep) => {
    const cache = await caches.open(cacheName)
    const key = keyOf(path, sum)
    const saved = await cache.match(key)
    if (saved) return saved
    const response = await fetch(request)
    // A full disk is no reason to fail: the file is simply not kept.
    if (keep && response.status === 200) event.waitUntil(cache.put(key, response.clone()).catch(() => {}))
    return response
  }
  if (Object.hasOwn(APP, path)) event.respondWith(answer(APP_CACHE, APP[path], false))
  else if (Object.hasOwn(MEDIA, path)) event.respondWith(answer(MEDIA_CACHE, MEDIA[path], true))
})
