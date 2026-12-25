import { type CSSProperties, type KeyboardEvent, type PointerEvent, useCallback, useEffect, useRef, useState } from 'react'

interface Drag {
  id: string
  from: number
  to: number
  /** Distance the row has been dragged, in pixels. */
  offset: number
  height: number
}

/** Where the pointer and every row were on the page when the drag began. */
interface Grab {
  id: string
  from: number
  y: number
  /** The pointer on the screen. */
  screenY: number
  rows: { top: number; height: number }[]
}

/** How far the row has been dragged, and which place in the list that is. */
function placeOf({ from, y, rows }: Grab, pointerY: number): Pick<Drag, 'offset' | 'to'> {
  const offset = pointerY + window.scrollY - y
  const middle = rows[from].top + rows[from].height / 2 + offset
  return { offset, to: rows.filter(({ top, height }, i) => i !== from && middle > top + height / 2).length }
}

/**
 * Drag to reorder a vertical list, by mouse, touch or keyboard.
 * Spread `handle(id)` on the grip, and `row(id)` on each row.
 */
export function useReorder(ids: readonly string[], onMove: (id: string, to: number) => void) {
  const listRef = useRef<HTMLUListElement>(null)
  const grab = useRef<Grab | null>(null)
  const pointerY = useRef(0)
  const [drag, setDrag] = useState<Drag | null>(null)

  const track = useCallback(() => {
    if (!grab.current) return
    const { offset, to } = placeOf(grab.current, pointerY.current)
    setDrag((drag) => (drag && (offset !== drag.offset || to !== drag.to) ? { ...drag, offset, to } : drag))
  }, [])

  // While dragging towards the top or bottom of the screen, the page scrolls along. A row picked up
  // close to an edge must not set the page moving by itself, so the pointer has to move that way first.
  const dragging = drag !== null
  useEffect(() => {
    if (!dragging) return
    let frame = 0
    const step = () => {
      const y = pointerY.current
      const moved = y - (grab.current?.screenY ?? y)
      const top = 110
      const bottom = window.innerHeight - 110
      const speed = y < top && moved < -8 ? y - top : y > bottom && moved > 8 ? y - bottom : 0
      if (speed) {
        window.scrollBy({ top: speed / 7, behavior: 'instant' })
        track()
      }
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [dragging, track])

  /** Counts where the pointer let go. What is on the screen can lag behind that on a busy phone. */
  const drop = (y: number) => {
    const start = grab.current
    if (!start) return
    const { to } = placeOf(start, y)
    letGo()
    if (to !== start.from) onMove(start.id, to)
  }
  const letGo = () => {
    grab.current = null
    setDrag(null)
  }

  const handle = (id: string) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      const rows = [...(listRef.current?.children ?? [])] as HTMLElement[]
      const from = ids.indexOf(id)
      if (event.button !== 0 || !rows[from]) return
      event.currentTarget.setPointerCapture(event.pointerId)
      pointerY.current = event.clientY
      grab.current = {
        id,
        from,
        y: event.clientY + window.scrollY,
        screenY: event.clientY,
        rows: rows.map((row) => {
          const { top, height } = row.getBoundingClientRect()
          return { top: top + window.scrollY, height }
        }),
      }
      setDrag({ id, from, to: from, offset: 0, height: rows[from].offsetHeight })
    },
    onPointerMove: (event: PointerEvent) => {
      if (!grab.current) return
      pointerY.current = event.clientY
      track()
    },
    onPointerUp: (event: PointerEvent) => drop(event.clientY),
    onPointerCancel: letGo,
    onKeyDown: (event: KeyboardEvent) => {
      const at = ids.indexOf(id)
      const to = event.key === 'ArrowUp' ? at - 1 : event.key === 'ArrowDown' ? at + 1 : -1
      if (to < 0 || to >= ids.length) return
      event.preventDefault()
      onMove(id, to)
    },
  })

  const row = (id: string): { style?: CSSProperties; 'data-dragging'?: true } => {
    if (!drag) return {}
    if (id === drag.id) return { style: { transform: `translateY(${drag.offset}px)`, position: 'relative', zIndex: 2 }, 'data-dragging': true }
    const at = ids.indexOf(id)
    const shift = at > drag.from && at <= drag.to ? -drag.height : at < drag.from && at >= drag.to ? drag.height : 0
    return { style: { transform: `translateY(${shift}px)`, transition: 'transform 180ms var(--ease-out)' } }
  }

  return { listRef, handle, row }
}
