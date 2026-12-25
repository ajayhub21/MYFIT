import { type CSSProperties, type KeyboardEvent, type PointerEvent, useCallback, useEffect, useRef, useState } from 'react'

interface Drag {
  id: string
  from: number
  to: number
  /** Distance the row has been dragged, in pixels. */
  offset: number
  height: number
}

/**
 * Drag to reorder a vertical list, by mouse, touch or keyboard.
 * Spread `handle(id)` on the grip, and `row(id)` on each row.
 */
export function useReorder(ids: readonly string[], onMove: (id: string, to: number) => void) {
  const listRef = useRef<HTMLUListElement>(null)
  const grab = useRef<{ y: number; rows: { top: number; height: number }[] } | null>(null)
  const pointerY = useRef(0)
  const [drag, setDrag] = useState<Drag | null>(null)

  const track = useCallback(() => {
    const start = grab.current
    if (!start) return
    const offset = pointerY.current + window.scrollY - start.y
    setDrag((drag) => {
      if (!drag) return drag
      const own = start.rows[drag.from]
      const middle = own.top + own.height / 2 + offset
      const to = start.rows.filter(({ top, height }, i) => i !== drag.from && middle > top + height / 2).length
      return offset !== drag.offset || to !== drag.to ? { ...drag, offset, to } : drag
    })
  }, [])

  // While dragging near the top or bottom of the screen, the page scrolls along.
  const dragging = drag !== null
  useEffect(() => {
    if (!dragging) return
    let frame = 0
    const step = () => {
      const edge = 110
      const y = pointerY.current
      const speed = y < edge ? y - edge : y > window.innerHeight - edge ? y - (window.innerHeight - edge) : 0
      if (speed) {
        window.scrollBy({ top: speed / 7, behavior: 'instant' })
        track()
      }
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [dragging, track])

  const finish = (commit: boolean) => {
    if (commit && drag && drag.to !== drag.from) onMove(drag.id, drag.to)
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
        y: event.clientY + window.scrollY,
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
    onPointerUp: () => finish(true),
    onPointerCancel: () => finish(false),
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
