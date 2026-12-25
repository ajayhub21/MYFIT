import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react'
import { useReducedMotion } from '../../hooks/useMediaQuery'
import { asset } from '../../lib/asset'
import { cx } from '../../lib/cx'
import { demos } from '../../scene/exercises'
import { createStage, type Stage } from '../../scene/stage'
import { Icon } from '../ui/Icon'
import styles from './Viewer3D.module.css'

const views = [
  { label: 'Front', turn: 0 },
  { label: 'Side', turn: 90 },
  { label: 'Back', turn: 180 },
]

/** The same 3D athlete as in the animations, live: turn it, slow it down or hold any moment. */
export default function Viewer3D({ demo: id }: { demo: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<Stage | null>(null)
  const scrubRef = useRef<HTMLInputElement>(null)
  /** Seconds into the loop. Kept outside React, as it changes on every frame. */
  const time = useRef(0)
  const drawRef = useRef<() => void>(() => {})
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const zoom = useRef(1)

  const reduced = useReducedMotion()
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [playing, setPlaying] = useState(!reduced)
  const [slow, setSlow] = useState(false)
  const [turned, setTurned] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    const box = canvas?.parentElement
    if (!canvas || !box) return
    let cancelled = false
    let observer: ResizeObserver | undefined

    createStage(canvas, asset('models/athlete.glb'))
      .then((stage) => {
        if (cancelled) return stage.dispose()
        stageRef.current = stage
        const demo = demos.get(id)
        if (!demo) throw new Error(`No demonstration called ${id}`)
        stage.show(demo)
        zoom.current = demo.zoom ?? 1
        time.current = 0
        const draw = () => {
          stage.seek(time.current)
          stage.render()
          if (scrubRef.current) scrubRef.current.value = String((time.current / stage.loopSeconds) * 100)
        }
        drawRef.current = draw
        observer = new ResizeObserver(([entry]) => {
          const { width, height } = entry.contentRect
          if (!width || !height) return
          stage.resize(width, height, Math.min(window.devicePixelRatio, 2))
          draw()
        })
        observer.observe(box)
        setState('ready')
      })
      .catch(() => !cancelled && setState('failed'))

    return () => {
      cancelled = true
      observer?.disconnect()
      stageRef.current?.dispose()
      stageRef.current = null
      drawRef.current = () => {}
    }
  }, [id])

  useEffect(() => {
    if (state !== 'ready' || !playing) return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const stage = stageRef.current
      if (stage) {
        time.current = (time.current + Math.min((now - last) / 1000, 0.1) * (slow ? 0.4 : 1)) % stage.loopSeconds
        drawRef.current()
      }
      last = now
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [state, playing, slow])

  const turnBy = (turn: number, tilt: number) => {
    const stage = stageRef.current
    if (!stage) return
    stage.look({ turn: stage.view.turn + turn, tilt: Math.min(70, Math.max(-8, stage.view.tilt + tilt)) }, zoom.current)
    drawRef.current()
  }
  const zoomBy = (factor: number) => {
    zoom.current = Math.min(3, Math.max(0.8, zoom.current * factor))
    turnBy(0, 0)
  }

  const onPointerDown = (event: PointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    setTurned(true)
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
  }
  const onPointerMove = (event: PointerEvent) => {
    const before = pointers.current.get(event.pointerId)
    if (!before) return
    const now = { x: event.clientX, y: event.clientY }
    const other = [...pointers.current].find(([pointer]) => pointer !== event.pointerId)?.[1]
    if (other) zoomBy(Math.hypot(now.x - other.x, now.y - other.y) / Math.max(Math.hypot(before.x - other.x, before.y - other.y), 1))
    else turnBy((before.x - now.x) * 0.5, (now.y - before.y) * 0.35)
    pointers.current.set(event.pointerId, now)
  }
  const onPointerEnd = (event: PointerEvent) => pointers.current.delete(event.pointerId)

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowLeft: [10, 0], ArrowRight: [-10, 0], ArrowUp: [0, 6], ArrowDown: [0, -6] }[event.key]
    if (step) turnBy(step[0], step[1])
    else if (event.key === '+' || event.key === '=') zoomBy(1.15)
    else if (event.key === '-') zoomBy(1 / 1.15)
    else return
    event.preventDefault()
  }

  return (
    <div className={styles.viewer}>
      <div className={styles.stage}>
        <canvas
          ref={canvasRef}
          className={styles.canvas}
          data-ready={state === 'ready' || undefined}
          tabIndex={0}
          role="application"
          aria-label="3D view of the exercise. Turn it with the arrow keys, zoom with plus and minus."
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          onKeyDown={onKeyDown}
        />
        {state !== 'ready' && (
          <p className={styles.message} role="status">
            {state === 'loading' ? 'Loading the 3D athlete…' : 'The 3D view cannot run on this device. The animation shows the same movement.'}
          </p>
        )}
        {state === 'ready' && !turned && <p className={styles.tip}>Drag to turn, pinch to zoom</p>}
      </div>
      <div className={styles.controls}>
        <button type="button" className={styles.round} onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause' : 'Play'}>
          <Icon name={playing ? 'pause' : 'play'} size={20} />
        </button>
        <input
          ref={scrubRef}
          type="range"
          min={0}
          max={100}
          step={0.5}
          defaultValue={0}
          aria-label="Position in the movement"
          onChange={(event) => {
            setPlaying(false)
            time.current = (Number(event.target.value) / 100) * (stageRef.current?.loopSeconds ?? 1) * 0.9999
            drawRef.current()
          }}
        />
        <button type="button" className={cx(styles.chip, slow && styles.on)} aria-pressed={slow} onClick={() => setSlow(!slow)}>
          Slow
        </button>
      </div>
      <div className={styles.views} role="group" aria-label="Look from">
        {views.map(({ label, turn }) => (
          <button
            key={label}
            type="button"
            className={styles.chip}
            onClick={() => {
              stageRef.current?.look({ turn, tilt: 6 }, zoom.current)
              drawRef.current()
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
