import type { InputImage, Pose, Results } from '@mediapipe/pose'
import { asset } from '../lib/asset'

/** One of the 33 body points the tracker reports. */
export interface Spot {
  x: number
  /** Downwards. */
  y: number
  z: number
  /** How sure the tracker is that the point is in view, 0 to 1. */
  seen: number
}

/** The body at one moment of the video. */
export interface Sight {
  /** Seconds into the video. */
  at: number
  /** In the picture. Both x and y count in picture heights, so angles come out right. */
  flat: Spot[]
  /** In space, in metres around the hips, as far as one camera can tell. */
  space: Spot[]
}

export interface Tracker {
  /** Finds the body in a picture. `at` has to rise from call to call. null when nobody is there. */
  read(image: InputImage, at: number): Promise<Sight | null>
  /** Forget the last picture, before a new video. */
  restart(): void
  close(): void
}

declare global {
  interface Window {
    Pose?: typeof Pose
  }
}

let script: Promise<void> | undefined

/** pose.js is a classic script that puts `Pose` on the window. */
function loadScript(): Promise<void> {
  script ??= new Promise<void>((resolve, reject) => {
    const tag = document.createElement('script')
    tag.src = asset('pose/pose.js')
    tag.onload = () => resolve()
    tag.onerror = () => {
      tag.remove()
      script = undefined
      reject(new Error('The body tracker could not be loaded. Connect to the internet and try again.'))
    }
    document.head.append(tag)
  })
  return script
}

const sizeOf = (image: InputImage) =>
  image instanceof HTMLVideoElement ? [image.videoWidth, image.videoHeight] : image instanceof HTMLImageElement ? [image.naturalWidth, image.naturalHeight] : [image.width, image.height]

/** Starts Google's MediaPipe Pose, which runs entirely on this device. */
export async function createTracker(): Promise<Tracker> {
  await loadScript()
  if (!window.Pose) throw new Error('The body tracker does not work in this browser.')
  const pose = new window.Pose({ locateFile: (file) => asset(`pose/${file}`) })
  pose.setOptions({ modelComplexity: 1, smoothLandmarks: true, enableSegmentation: false, minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 })
  let latest: Results | null = null
  pose.onResults((results) => {
    latest = results
  })
  await pose.initialize()
  // The tracker smooths over time and only accepts rising times, so every video continues the clock.
  let clock = 0
  let start = 0

  return {
    async read(image, at) {
      latest = null
      clock = Math.max(clock + 1, start + at * 1000)
      await pose.send({ image }, clock)
      // Set by onResults while `send` was running.
      const found = latest as Results | null
      if (!found?.poseLandmarks || !found.poseWorldLandmarks) return null
      const [width, height] = sizeOf(image)
      const aspect = width / height
      const seen = (spot: { visibility?: number }) => spot.visibility ?? 0
      return {
        at,
        flat: found.poseLandmarks.map((spot) => ({ x: spot.x * aspect, y: spot.y, z: spot.z * aspect, seen: seen(spot) })),
        space: found.poseWorldLandmarks.map((spot) => ({ x: spot.x, y: spot.y, z: spot.z, seen: seen(spot) })),
      }
    },
    restart() {
      pose.reset()
      start = clock + 1000
    },
    close: () => void pose.close(),
  }
}
