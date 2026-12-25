import type { DateKey } from './dates'
import { newId } from './format'
import { keepStorage } from './saveState'

/**
 * Photos and videos. They live in this browser's own database on this device and are never
 * uploaded. Pictures are saved smaller than the camera's original, which also removes the location
 * a phone writes into its photos.
 */
export type Pose = 'front' | 'side' | 'back'

export interface Photo {
  id: string
  date: DateKey
  at: number
  pose: Pose
  width: number
  height: number
  thumb: Blob
}

const PHOTOS = 'photos'
/** Full-size pictures and videos, by id. Apart from the list, so opening the list stays quick. */
const FILES = 'files'

let opening: Promise<IDBDatabase> | undefined

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('myfit-media', 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(PHOTOS, { keyPath: 'id' })
      request.result.createObjectStore(FILES)
    }
    request.onsuccess = () => {
      const database = request.result
      // Lets go when another tab needs to change the database, or when the browser closes it.
      database.onversionchange = () => database.close()
      database.onclose = () => (opening = undefined)
      resolve(database)
    }
    request.onerror = () => reject(request.error)
  }).catch((problem: unknown) => {
    opening = undefined
    throw problem
  })
  return opening
}

async function read<T>(store: string, ask: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await open()
  return new Promise((resolve, reject) => {
    const request = ask(database.transaction(store).objectStore(store))
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function write(change: (photos: IDBObjectStore, files: IDBObjectStore) => void): Promise<void> {
  const database = await open()
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction([PHOTOS, FILES], 'readwrite')
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error)
    change(transaction.objectStore(PHOTOS), transaction.objectStore(FILES))
  })
  keepStorage()
}

/* -------------------------------------------------------------------------- */
/* The list of photos, shared by the whole app                                */
/* -------------------------------------------------------------------------- */

/** null while the list is loading. */
let photos: readonly Photo[] | null = null
let problem = false
let channel: BroadcastChannel | undefined
const listeners = new Set<() => void>()

const readPhotos = async () => (await read<Photo[]>(PHOTOS, (store) => store.getAll())).sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at)

/** Every photo, the oldest first. None when this browser refuses to store photos. */
export const allPhotos = (): Promise<Photo[]> => readPhotos().catch(() => [])

async function refresh(): Promise<void> {
  try {
    photos = await readPhotos()
    problem = false
  } catch {
    // A private window, or storage switched off. The rest of the app works without photos.
    photos = []
    problem = true
  }
  listeners.forEach((listener) => listener())
}

async function changed(): Promise<void> {
  await refresh()
  channel?.postMessage('changed')
}

export const getPhotos = (): readonly Photo[] | null => photos
/** Whether this browser refuses to store photos. */
export const photosBlocked = (): boolean => problem

export function subscribePhotos(listener: () => void): () => void {
  listeners.add(listener)
  if (listeners.size === 1) {
    channel = 'BroadcastChannel' in globalThis ? new BroadcastChannel('myfit-media') : undefined
    if (channel) channel.onmessage = () => void refresh()
    void refresh()
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size) return
    channel?.close()
    channel = undefined
  }
}

/* -------------------------------------------------------------------------- */
/* Pictures                                                                   */
/* -------------------------------------------------------------------------- */

async function shrink(picture: ImageBitmap, longest: number, quality: number): Promise<{ blob: Blob; width: number; height: number }> {
  const scale = Math.min(1, longest / Math.max(picture.width, picture.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(picture.width * scale)
  canvas.height = Math.round(picture.height * scale)
  const context = canvas.getContext('2d')!
  context.imageSmoothingQuality = 'high'
  context.drawImage(picture, 0, 0, canvas.width, canvas.height)
  // JPEG, because not every phone browser can write WebP.
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality))
  if (!blob) throw new Error('The photo could not be saved on this device.')
  return { blob, width: canvas.width, height: canvas.height }
}

const isFull = (error: unknown) => error instanceof DOMException && error.name === 'QuotaExceededError'

type Details = Pick<Photo, 'id' | 'date' | 'at' | 'pose'>

async function store(file: Blob, { id, date, at, pose }: Details, full: (picture: ImageBitmap) => Promise<{ blob: Blob; width: number; height: number }>): Promise<Photo> {
  let picture: ImageBitmap
  try {
    picture = await createImageBitmap(file)
  } catch {
    throw new Error('This picture could not be opened. Try a JPEG or PNG photo.')
  }
  try {
    const { blob, width, height } = await full(picture)
    const photo: Photo = { id, date, at, pose, width, height, thumb: (await shrink(picture, 420, 0.8)).blob }
    await write((list, files) => {
      list.put(photo)
      files.put(blob, id)
    })
    return photo
  } catch (error) {
    throw isFull(error) ? new Error('There is no space left on this device for more photos.', { cause: error }) : error
  } finally {
    picture.close()
  }
}

/** Saves a picture from the camera or the gallery. Throws an Error with a message for the person using the app. */
export async function savePhoto(file: Blob, { date, pose }: Pick<Photo, 'date' | 'pose'>): Promise<Photo> {
  const photo = await store(file, { id: newId(), date, at: Date.now(), pose }, (picture) => shrink(picture, 1440, 0.86))
  await changed()
  return photo
}

/** Puts photos from a backup back, unchanged. Returns the ids of those that were not here yet. */
export async function restorePhotos(packed: readonly (Details & { open: () => Promise<Blob> })[]): Promise<string[]> {
  const here = new Set((await allPhotos()).map(({ id }) => id))
  const added: string[] = []
  try {
    for (const { open, ...details } of packed) {
      if (here.has(details.id)) continue
      const blob = new Blob([await open()], { type: 'image/jpeg' })
      await store(blob, details, ({ width, height }) => Promise.resolve({ blob, width, height }))
      added.push(details.id)
    }
  } finally {
    await changed()
  }
  return added
}

export async function changePhoto(photo: Photo, changes: Partial<Pick<Photo, 'pose' | 'date'>>): Promise<void> {
  await write((list) => list.put({ ...photo, ...changes }))
  await changed()
}

export async function removePhotos(ids: readonly string[]): Promise<void> {
  await write((list, files) => {
    for (const id of ids) {
      list.delete(id)
      files.delete(id)
    }
  })
  await changed()
}

/** The full-size picture, or a video. */
export const getFile = (id: string): Promise<Blob | undefined> => read<Blob | undefined>(FILES, (store) => store.get(id) as IDBRequest<Blob | undefined>)

export async function saveVideo(id: string, video: Blob): Promise<void> {
  try {
    await write((_, files) => files.put(video, id))
  } catch (error) {
    throw isFull(error) ? new Error('There is no space left on this device for this video.', { cause: error }) : error
  }
}

export const removeVideo = (id: string): Promise<void> => write((_, files) => files.delete(id))
