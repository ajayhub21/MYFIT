/** Whether the data on screen is safely stored. `damaged`: the stored data could not be read at the start. */
export type SaveState = 'ok' | 'failed' | 'damaged'

let state: SaveState = 'ok'
const listeners = new Set<() => void>()

/** Asks the browser not to clear this app's data when the device runs low on space. */
export const keepStorage = (): void => void navigator.storage?.persist?.().catch(() => false)

export const getSaveState = (): SaveState => state
export function setSaveState(next: SaveState): void {
  if (next === state) return
  state = next
  listeners.forEach((listener) => listener())
}
export function subscribeSaveState(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
