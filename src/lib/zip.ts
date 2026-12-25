/**
 * Writes and opens ZIP files, just enough for backups. Files are stored as they are, because photos
 * do not get smaller. They are read one by one, so hundreds of photos never sit in memory together.
 */
const LOCAL = 0x04034b50
const CENTRAL = 0x02014b50
const END = 0x06054b50
const UTF8 = 0x0800

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  let value = n
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
  return value >>> 0
})

function checksum(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

/** A header: numbers of 2 or 4 bytes, one after the other. */
function header(...fields: [bytes: 2 | 4, value: number][]): Uint8Array<ArrayBuffer> {
  const view = new DataView(new ArrayBuffer(fields.reduce((sum, [bytes]) => sum + bytes, 0)))
  let at = 0
  for (const [bytes, value] of fields) {
    if (bytes === 2) view.setUint16(at, value, true)
    else view.setUint32(at, value, true)
    at += bytes
  }
  return new Uint8Array(view.buffer)
}

export interface ZipEntry {
  name: string
  content: Blob
}

export async function packZip(entries: readonly ZipEntry[], now = new Date()): Promise<Blob> {
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()
  const parts: BlobPart[] = []
  const index: BlobPart[] = []
  let offset = 0
  let indexSize = 0
  for (const { name, content } of entries) {
    const label = new TextEncoder().encode(name)
    const crc = checksum(new Uint8Array(await content.arrayBuffer()))
    const shared: [2 | 4, number][] = [[2, 20], [2, UTF8], [2, 0], [2, time], [2, date], [4, crc], [4, content.size], [4, content.size], [2, label.length], [2, 0]]
    const local = header([4, LOCAL], ...shared)
    const central = header([4, CENTRAL], [2, 20], ...shared, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset])
    parts.push(local, label, content)
    index.push(central, label)
    offset += local.length + label.length + content.size
    indexSize += central.length + label.length
  }
  const end = header([4, END], [2, 0], [2, 0], [2, entries.length], [2, entries.length], [4, indexSize], [4, offset], [2, 0])
  return new Blob([...parts, ...index, end], { type: 'application/zip' })
}

const bytesOf = async (blob: Blob) => new DataView(await blob.arrayBuffer())

/** The files in a ZIP, by name. Each one is only read when it is asked for. */
export async function openZip(file: Blob): Promise<Map<string, () => Promise<Blob>>> {
  // The list of files is at the end, before a comment of at most 65,535 bytes.
  const tail = await bytesOf(file.slice(Math.max(0, file.size - 65_557)))
  let end = tail.byteLength - 22
  while (end >= 0 && tail.getUint32(end, true) !== END) end--
  if (end < 0) throw new Error('This is not a ZIP file.')

  const [size, start] = [tail.getUint32(end + 12, true), tail.getUint32(end + 16, true)]
  const index = await bytesOf(file.slice(start, start + size))
  const files = new Map<string, () => Promise<Blob>>()
  for (let at = 0; at + 46 <= index.byteLength && index.getUint32(at, true) === CENTRAL; ) {
    const method = index.getUint16(at + 10, true)
    const packed = index.getUint32(at + 20, true)
    const [name, extra, comment] = [28, 30, 32].map((field) => index.getUint16(at + field, true))
    const offset = index.getUint32(at + 42, true)
    files.set(new TextDecoder().decode(new Uint8Array(index.buffer, at + 46, name)), async () => {
      const local = await bytesOf(file.slice(offset, offset + 30))
      const from = offset + 30 + local.getUint16(26, true) + local.getUint16(28, true)
      const content = file.slice(from, from + packed)
      if (method === 0) return content
      // Someone unpacked the backup and packed it again.
      if (method === 8) return new Response(content.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob()
      throw new Error('This ZIP file is packed in a way MY FIT cannot open.')
    })
    at += 46 + name + extra + comment
  }
  return files
}
