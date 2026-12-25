/** Hands a file to the browser's download manager. */
export function saveFile(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // Some phones start reading a moment later.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
