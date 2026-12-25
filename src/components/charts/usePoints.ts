import { type KeyboardEvent, type PointerEvent, useState } from 'react'

/**
 * The point under the finger, mouse or keyboard. The nearest one counts, so nobody has to hit a dot.
 * `positions` are the x positions of the points in pixels, left to right.
 */
export function usePoints(positions: readonly number[]) {
  const [chosen, setChosen] = useState<number | null>(null)
  const active = chosen !== null && chosen < positions.length ? chosen : null

  const onPointer = (event: PointerEvent<HTMLElement>) => {
    if (!positions.length) return
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left
    let nearest = 0
    positions.forEach((position, i) => {
      if (Math.abs(position - x) < Math.abs(positions[nearest] - x)) nearest = i
    })
    setChosen(nearest)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const last = positions.length - 1
    const from = active ?? last
    const next = { ArrowLeft: active === null ? last : from - 1, ArrowRight: active === null ? last : from + 1, Home: 0, End: last }[event.key]
    if (event.key === 'Escape') setChosen(null)
    if (next === undefined || last < 0) return
    event.preventDefault()
    setChosen(Math.min(Math.max(next, 0), last))
  }

  return {
    active,
    handlers: {
      onPointerDown: onPointer,
      onPointerMove: onPointer,
      onPointerLeave: (event: PointerEvent<HTMLElement>) => event.pointerType === 'mouse' && setChosen(null),
      onKeyDown,
      onBlur: () => setChosen(null),
    },
  }
}
