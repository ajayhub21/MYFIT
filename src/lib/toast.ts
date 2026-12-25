export interface Toast {
  id: number
  message: string
  action?: { label: string; run: () => void }
}

let current: Toast | null = null
let count = 0
const listeners = new Set<() => void>()

/** Shows a short message at the bottom of the screen, with an optional button such as Undo. */
export function toast(message: string, action?: Toast['action']): void {
  current = { id: ++count, message, action }
  listeners.forEach((listener) => listener())
}

export function hideToast(id: number): void {
  if (current?.id !== id) return
  current = null
  listeners.forEach((listener) => listener())
}

export const getToast = (): Toast | null => current
export function subscribeToast(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
