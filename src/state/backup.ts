import { type DateKey, fromKey, isDateKey, toKey } from '../lib/dates'
import { allPhotos, getFile, type Pose } from '../lib/media'
import { openZip, packZip } from '../lib/zip'
import { NOT_A_BACKUP, pack, readBackup } from './storage'
import type { AppData } from './types'

/** Everything in one file: a .json, or a .zip with the photos in a folder beside it. */
export async function makeBackup(data: AppData): Promise<{ file: Blob; name: string; photos: number }> {
  const name = `myfit-backup-${toKey(new Date())}`
  const json = new Blob([pack(data)], { type: 'application/json' })
  const photos = await allPhotos()
  if (!photos.length) return { file: json, name: `${name}.json`, photos: 0 }
  const entries = [{ name: 'data.json', content: json }]
  for (const { id, date, pose, thumb } of photos) entries.push({ name: `photos/${date}-${pose}-${id}.jpg`, content: (await getFile(id)) ?? thumb })
  return { file: await packZip(entries), name: `${name}.zip`, photos: photos.length }
}

export interface PackedPhoto {
  id: string
  date: DateKey
  at: number
  pose: Pose
  open: () => Promise<Blob>
}

/** Reads a backup file. Throws an Error with a message for the person using the app. */
export async function openBackup(file: Blob): Promise<{ data: AppData; photos: PackedPhoto[] }> {
  const start = new Uint8Array(await file.slice(0, 2).arrayBuffer())
  if (start[0] !== 0x50 || start[1] !== 0x4b) return { data: readBackup(await file.text()), photos: [] }

  // Phones like to unpack a ZIP. Packed again, everything sits in a folder with some other name.
  const files = await openZip(file)
  const data = [...files].find(([name]) => /^([^/]+\/)?data\.json$/.test(name))?.[1]
  if (!data) throw new Error(NOT_A_BACKUP)
  const photos = [...files].flatMap(([name, open], index): PackedPhoto[] => {
    const [, date, pose, id] = /^(?:[^/]+\/)?photos\/(\d{4}-\d\d-\d\d)-(front|side|back)-([\w-]+)\.jpg$/.exec(name) ?? []
    // Photos of one day stay in the order they were taken in.
    return isDateKey(date) ? [{ id, date, at: fromKey(date).getTime() + index, pose: pose as Pose, open }] : []
  })
  return { data: readBackup(await (await data()).text()), photos }
}
