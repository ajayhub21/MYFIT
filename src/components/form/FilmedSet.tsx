import { type RefObject, useEffect, useRef } from 'react'
import { bodyAt, drawBody } from '../../form/overlay'
import type { Sight } from '../../form/tracker'
import styles from './Form.module.css'

interface FilmedSetProps {
  video: Blob
  /** The followed joints, to draw over the video. */
  sights?: readonly Sight[]
  /** Where to begin, in seconds. */
  from?: number
  videoRef: RefObject<HTMLVideoElement | null>
}

/** The filmed set, with the joints the phone followed drawn over it. */
export function FilmedSet({ video: file, sights, from = 0, videoRef }: FilmedSetProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const video = videoRef.current!
    const canvas = canvasRef.current!
    const url = URL.createObjectURL(file)
    let frame = 0
    const draw = () => {
      if (!video.videoWidth) return
      if (canvas.width !== video.videoWidth) Object.assign(canvas, { width: video.videoWidth, height: video.videoHeight })
      canvas.getContext('2d')!.clearRect(0, 0, canvas.width, canvas.height)
      const body = sights && bodyAt(sights, video.currentTime)
      if (body) drawBody(canvas, body)
    }
    const follow = () => {
      draw()
      cancelAnimationFrame(frame)
      if (!video.paused) frame = requestAnimationFrame(follow)
    }
    const events = ['loadeddata', 'seeked', 'play', 'pause'] as const
    events.forEach((event) => video.addEventListener(event, follow))
    // The fragment makes phones show this moment instead of an empty frame.
    video.src = `${url}#t=${Math.max(from, 0.01).toFixed(2)}`
    return () => {
      cancelAnimationFrame(frame)
      events.forEach((event) => video.removeEventListener(event, follow))
      video.removeAttribute('src')
      video.load()
      URL.revokeObjectURL(url)
    }
  }, [file, sights, from, videoRef])

  return (
    <div className={styles.film}>
      <video ref={videoRef} controls playsInline muted loop preload="auto" aria-label="The set you filmed" />
      <canvas ref={canvasRef} aria-hidden="true" />
    </div>
  )
}
