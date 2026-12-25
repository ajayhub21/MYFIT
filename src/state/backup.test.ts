// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import type { Photo } from '../lib/media'
import { openZip, packZip } from '../lib/zip'
import { sampleData } from '../test/sample'
import { makeBackup, openBackup } from './backup'

const album: { photos: Photo[]; files: Map<string, Blob> } = { photos: [], files: new Map() }
vi.mock('../lib/media', () => ({
  allPhotos: () => Promise.resolve(album.photos),
  getFile: (id: string) => Promise.resolve(album.files.get(id)),
}))

const jpeg = (...bytes: number[]) => new Blob([new Uint8Array([0xff, 0xd8, ...bytes])], { type: 'image/jpeg' })
const addPhoto = (id: string, date: string, pose: Photo['pose'], blob: Blob | undefined, thumb = jpeg(0)) => {
  album.photos.push({ id, date, at: 0, pose, width: 3, height: 4, thumb })
  if (blob) album.files.set(id, blob)
}
const bytes = async (blob: Blob) => [...new Uint8Array(await blob.arrayBuffer())]

describe('ZIP files', () => {
  it('gives back what went in, names with accents and empty files included', async () => {
    const zip = await openZip(await packZip([
      { name: 'hello.txt', content: new Blob(['Hello']) },
      { name: 'photos/grün.jpg', content: jpeg(1, 2, 3) },
      { name: 'empty', content: new Blob([]) },
    ]))
    expect([...zip.keys()]).toEqual(['hello.txt', 'photos/grün.jpg', 'empty'])
    expect(await (await zip.get('hello.txt')!()).text()).toBe('Hello')
    expect(await bytes(await zip.get('photos/grün.jpg')!())).toEqual([0xff, 0xd8, 1, 2, 3])
    expect((await zip.get('empty')!()).size).toBe(0)
  })

  it('writes the check sums other programs look for', async () => {
    const zip = await packZip([{ name: 'a', content: new Blob(['123456789']) }])
    const view = new DataView(await zip.arrayBuffer())
    // The published CRC-32 check value for the text "123456789".
    expect(view.getUint32(14, true)).toBe(0xcbf43926)
  })

  it('refuses something else', async () => {
    await expect(openZip(new Blob(['PK but not really a ZIP file at all']))).rejects.toThrow('not a ZIP file')
  })
})

describe('backups', () => {
  const data = sampleData('2026-12-25', 2)

  it('is a readable .json without photos', async () => {
    album.photos = []
    const { file, name } = await makeBackup(data)
    expect(name).toMatch(/^myfit-backup-\d{4}-\d\d-\d\d\.json$/)
    expect(await openBackup(file)).toEqual({ data, photos: [] })
  })

  it('takes the photos along in a .zip and finds them again', async () => {
    album.photos = []
    addPhoto('7c0e-a1', '2026-12-01', 'front', jpeg(1))
    addPhoto('7c0e-a2', '2026-12-01', 'side', jpeg(2))
    addPhoto('7c0e-a3', '2026-12-24', 'back', undefined, jpeg(9))
    const { file, name } = await makeBackup(data)
    expect(name).toMatch(/\.zip$/)
    const backup = await openBackup(file)
    expect(backup.data).toEqual(data)
    expect(backup.photos.map(({ id, date, pose }) => [id, date, pose])).toEqual([
      ['7c0e-a1', '2026-12-01', 'front'],
      ['7c0e-a2', '2026-12-01', 'side'],
      ['7c0e-a3', '2026-12-24', 'back'],
    ])
    expect(backup.photos[0].at).toBeLessThan(backup.photos[1].at)
    expect(await bytes(await backup.photos[1].open())).toEqual([0xff, 0xd8, 2])
    // The full picture was gone, so the small one stands in for it.
    expect(await bytes(await backup.photos[2].open())).toEqual([0xff, 0xd8, 9])
  })

  it('opens a backup that was unpacked and packed again into a folder', async () => {
    const { file } = await makeBackup(data)
    const files = await openZip(file)
    const again = await packZip(await Promise.all([...files].map(async ([name, open]) => ({ name: `Backup 2/${name}`, content: await open() }))))
    const backup = await openBackup(again)
    expect(backup.data).toEqual(data)
    expect(backup.photos).toHaveLength(3)
  })

  it('says so when the file is something else', async () => {
    await expect(openBackup(new Blob(['a shopping list']))).rejects.toThrow('not a MY FIT backup')
    await expect(openBackup(await packZip([{ name: 'holiday.jpg', content: jpeg(1) }]))).rejects.toThrow('not a MY FIT backup')
  })
})
