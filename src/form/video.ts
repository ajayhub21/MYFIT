import type { Sight, Tracker } from './tracker'

/** Only the first part of a long video is looked at. */
export const LONGEST = 90
/** Pictures looked at in one video, at most. */
const MOST = 500
const RATE = 10
/** Plenty for the tracker, and quick to handle for a phone. */
const LONGEST_SIDE = 640

const NOT_PLAYABLE = 'This video could not be opened. Try another one, or film a new set.'

/** Waits for an event of the video, and gives up when nothing happens. */
function next(video: HTMLVideoElement, event: 'loadeddata' | 'seeked' | 'durationchange', patience = 12_000): Promise<void> {
  return new Promise((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer)
      video.removeEventListener(event, done)
      video.removeEventListener('error', failed)
    }
    const done = () => (stop(), resolve())
    const failed = () => (stop(), reject(new Error(NOT_PLAYABLE)))
    const timer = setTimeout(failed, patience)
    video.addEventListener(event, done)
    video.addEventListener('error', failed)
  })
}

async function seek(video: HTMLVideoElement, seconds: number): Promise<void> {
  const arrived = next(video, 'seeked')
  video.currentTime = seconds
  await arrived
}

/** Some recorders write no length into the file. Browsers find it out by jumping far ahead. */
async function lengthOf(video: HTMLVideoElement): Promise<number> {
  if (Number.isFinite(video.duration)) return video.duration
  const known = next(video, 'durationchange')
  video.currentTime = 1e7
  await known
  return video.duration
}

export interface ScanOptions {
  signal: AbortSignal
  /** After every picture. The canvas still shows it. `share` runs from 0 to 1. */
  onStep(share: number, sight: Sight | null): void
}

/** Goes through a video and follows the body. The pictures appear on `canvas` on the way. */
export async function scan(video: HTMLVideoElement, canvas: HTMLCanvasElement, tracker: Tracker, { signal, onStep }: ScanOptions): Promise<Sight[]> {
  if (video.error) throw new Error(NOT_PLAYABLE)
  if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) await next(video, 'loadeddata', 30_000)
  const length = Math.min(await lengthOf(video), LONGEST)
  if (!video.videoWidth || !(length > 0)) throw new Error(NOT_PLAYABLE)

  const scale = Math.min(1, LONGEST_SIDE / Math.max(video.videoWidth, video.videoHeight))
  canvas.width = Math.round(video.videoWidth * scale)
  canvas.height = Math.round(video.videoHeight * scale)
  const context = canvas.getContext('2d')!
  const step = Math.max(1 / RATE, length / MOST)

  tracker.restart()
  const sights: Sight[] = []
  for (let at = 0; at < length; at += step) {
    await seek(video, at)
    signal.throwIfAborted()
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    const sight = await tracker.read(canvas, at)
    signal.throwIfAborted()
    if (sight) sights.push(sight)
    onStep(Math.min((at + step) / length, 1), sight)
  }
  return sights
}
