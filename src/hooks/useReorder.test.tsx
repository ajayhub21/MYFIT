import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useReorder } from './useReorder'

const ROW = 80
const onMove = vi.fn()

function List() {
  const ids = ['one', 'two', 'three']
  const { listRef, handle, row } = useReorder(ids, onMove)
  return (
    <ul ref={listRef}>
      {ids.map((id) => (
        <li key={id} {...row(id)}>
          <button type="button" {...handle(id)}>
            {id}
          </button>
        </li>
      ))}
    </ul>
  )
}

const point = (type: string, clientY: number) => new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientY })

describe('dragging a row to a new place', () => {
  beforeEach(() => {
    onMove.mockClear()
    HTMLElement.prototype.setPointerCapture = () => {}
    vi.spyOn(HTMLLIElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const top = [...this.parentElement!.children].indexOf(this) * ROW
      return { top, height: ROW } as DOMRect
    })
  })
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  const drag = (name: string, from: number, ...path: number[]) => {
    render(<List />)
    const grip = screen.getByRole('button', { name })
    act(() => void grip.dispatchEvent(point('pointerdown', from)))
    // All at once, like a phone that is too busy to draw in between.
    act(() => {
      for (const y of path) grip.dispatchEvent(point('pointermove', y))
      grip.dispatchEvent(point('pointerup', path.at(-1) ?? from))
    })
  }

  it('counts where the finger let go, not what was drawn last', () => {
    drag('three', 200, 150, 90, 30)
    expect(onMove).toHaveBeenCalledExactlyOnceWith('three', 0)
  })

  it('moves a row down', () => {
    drag('one', 40, 90, 130)
    expect(onMove).toHaveBeenCalledExactlyOnceWith('one', 1)
  })

  it('scrolls the page only when the finger moves towards the edge of the screen', async () => {
    const scrollBy = vi.spyOn(window, 'scrollBy').mockImplementation(() => {})
    const frames = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 80)))
    render(<List />)
    const grip = screen.getByRole('button', { name: 'three' })
    const low = window.innerHeight - 60
    act(() => void grip.dispatchEvent(point('pointerdown', low)))
    await frames()
    act(() => void grip.dispatchEvent(point('pointermove', low - 20)))
    await frames()
    expect(scrollBy).not.toHaveBeenCalled()
    act(() => void grip.dispatchEvent(point('pointermove', low + 30)))
    await frames()
    expect(scrollBy).toHaveBeenCalledWith({ top: 80 / 7, behavior: 'instant' })
  })

  it('leaves the list alone when the row is put back', () => {
    drag('two', 120, 20, 118)
    expect(onMove).not.toHaveBeenCalled()
  })

  it('leaves the list alone when the drag is interrupted', () => {
    render(<List />)
    const grip = screen.getByRole('button', { name: 'three' })
    act(() => {
      grip.dispatchEvent(point('pointerdown', 200))
      grip.dispatchEvent(point('pointermove', 30))
      grip.dispatchEvent(point('pointercancel', 30))
      grip.dispatchEvent(point('pointerup', 30))
    })
    expect(onMove).not.toHaveBeenCalled()
  })
})
