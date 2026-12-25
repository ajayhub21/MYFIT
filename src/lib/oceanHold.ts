/** Lets the animated sea rest while something else needs the battery: open sheets, the 3D viewer, a workout. */
let holds = 0
const listeners = new Set<() => void>()

export function holdOcean(): () => void {
  holds++
  listeners.forEach((listener) => listener())
  let released = false
  return () => {
    if (released) return
    released = true
    holds--
    listeners.forEach((listener) => listener())
  }
}

export const isOceanHeld = (): boolean => holds > 0
export function subscribeOceanHold(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
