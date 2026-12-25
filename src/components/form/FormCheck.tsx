import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { exercises } from '../../data/exercises'
import { filmGuides, placeOf } from '../../form/guides'
import { judge, type Problem, type Verdict } from '../../form/judge'
import { drawBody } from '../../form/overlay'
import { createTracker, type Sight } from '../../form/tracker'
import { LONGEST, scan } from '../../form/video'
import { useToday } from '../../hooks/useToday'
import { asset } from '../../lib/asset'
import { formatNumber, newId, plural } from '../../lib/format'
import { saveVideo } from '../../lib/media'
import { toast } from '../../lib/toast'
import { useAppDispatch } from '../../state/hooks'
import { checksSlice } from '../../state/slices'
import { Button } from '../ui/Button'
import { Switch } from '../ui/Field'
import { Icon } from '../ui/Icon'
import { Meter } from '../ui/Meter'
import { Sheet } from '../ui/Sheet'
import { FilmedSet } from './FilmedSet'
import { Findings } from './Findings'
import styles from './Form.module.css'

type Good = Extract<Verdict, { problem: null }>
type Stage = { name: 'ready' } | { name: 'working'; file: File } | { name: 'done'; file: File; sights: Sight[]; verdict: Good } | { name: 'failed'; message: string }

export const toWorkOn = (findings: readonly { good: boolean }[]): string => {
  const count = findings.filter(({ good }) => !good).length
  return count ? `${plural(count, 'thing')} to work on` : 'all good'
}

/** Films a set with the phone's camera app and compares it with the guide, on this device. */
export function FormCheck({ exercise, onClose }: { exercise: { name: string; demo: string }; onClose: () => void }) {
  const guide = filmGuides.get(exercise.demo)!
  const [stage, setStage] = useState<Stage>({ name: 'ready' })
  const again = () => setStage({ name: 'ready' })

  const finish = (file: File, sights: Sight[]) => {
    const verdict = judge(sights, guide)
    setStage(verdict.problem === null ? { name: 'done', file, sights, verdict } : { name: 'failed', message: explain(verdict.problem, verdict.view, guide.view) })
  }

  if (stage.name === 'done') return <Result {...stage} exercise={exercise} onAgain={again} onClose={onClose} />
  return (
    <Sheet title="Check my form" onClose={onClose}>
      {stage.name === 'working' ? (
        <Working file={stage.file} onDone={(sights) => finish(stage.file, sights)} onFail={(message) => setStage({ name: 'failed', message })} onCancel={again} />
      ) : (
        <Ready exercise={exercise} view={guide.view} problem={stage.name === 'failed' ? stage.message : ''} onFile={(file) => setStage({ name: 'working', file })} />
      )}
    </Sheet>
  )
}

function explain(problem: Problem, seen: number | null, wanted: number): string {
  if (problem === 'view' && seen !== null) return `Your phone seems to have stood ${placeOf(seen)}. For this exercise it has to stand ${placeOf(wanted)}.`
  if (problem === 'hidden') return 'Your arms or legs were covered most of the time. Move the phone so that nothing stands between you and the camera.'
  if (problem === 'still') return 'No full reps were found. Film one whole set, and keep the phone still.'
  return 'Nobody was found in this video. Fit your whole body in the picture and film where it is bright.'
}

function Ready({ exercise, view, problem, onFile }: { exercise: { name: string; demo: string }; view: number; problem: string; onFile: (file: File) => void }) {
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)
  const oneArm = exercises.get(exercise.demo)?.side
  const input = (ref: typeof cameraRef, label: string, camera: boolean) => (
    <input
      ref={ref}
      type="file"
      accept="video/*"
      capture={camera ? 'environment' : undefined}
      hidden
      aria-label={label}
      onChange={(event) => {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (file) onFile(file)
      }}
    />
  )
  return (
    <div className={styles.ready}>
      {problem && (
        <p role="alert" className={styles.problem}>
          <Icon name="warning" /> {problem}
        </p>
      )}
      <figure className={styles.example}>
        <img src={asset(`demos/${exercise.demo}.film.webp`)} alt={`${exercise.name}, seen from where the phone should stand`} width={270} height={360} />
        <figcaption>Your video should look like this</figcaption>
      </figure>
      <ol className={styles.tips}>
        <li>
          Stand your phone {placeOf(view)}
          {oneArm && ', on the side of the working arm'}. About three steps away and hip high works well.
        </li>
        <li>Fit your whole body in the picture. Only you should be in it.</li>
        <li>Film one normal set, then stop the recording.</li>
      </ol>
      <div className={styles.choose}>
        <Button size="lg" onClick={() => cameraRef.current?.click()}>
          <Icon name="video" /> Film a set
        </Button>
        <Button size="lg" variant="secondary" onClick={() => galleryRef.current?.click()}>
          <Icon name="upload" /> Choose a video
        </Button>
        {input(cameraRef, 'Film a set', true)}
        {input(galleryRef, 'Choose a video', false)}
      </div>
      <p className={styles.quiet}>Your phone checks the video itself, and nothing is uploaded. The first check downloads the body tracker, about 16 MB.</p>
    </div>
  )
}

function Working({ file, onDone, onFail, onCancel }: { file: File; onDone: (sights: Sight[]) => void; onFail: (message: string) => void; onCancel: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [share, setShare] = useState(0)
  const done = useEffectEvent(onDone)
  const fail = useEffectEvent(onFail)

  useEffect(() => {
    const video = videoRef.current!
    const canvas = canvasRef.current!
    const url = URL.createObjectURL(file)
    const stop = new AbortController()
    video.src = url
    const run = async () => {
      const tracker = await createTracker()
      try {
        stop.signal.throwIfAborted()
        const sights = await scan(video, canvas, tracker, {
          signal: stop.signal,
          onStep(now, sight) {
            if (sight) drawBody(canvas, sight.flat)
            setShare(now)
          },
        })
        done(sights)
      } finally {
        tracker.close()
      }
    }
    run().catch((problem: unknown) => {
      if (!stop.signal.aborted) fail(problem instanceof Error ? problem.message : 'The video could not be checked. Please try again.')
    })
    return () => {
      stop.abort()
      video.removeAttribute('src')
      video.load()
      URL.revokeObjectURL(url)
    }
  }, [file])

  return (
    <div className={styles.working}>
      <div className={styles.film}>
        <canvas ref={canvasRef} className={styles.preview} aria-hidden="true" />
        <video ref={videoRef} muted playsInline preload="auto" className={styles.source} aria-hidden="true" />
      </div>
      <p role="status">{share ? 'Following your joints' : 'Getting the body tracker ready'}</p>
      <Meter label="Checking the video" value={share} max={1} />
      <p className={styles.quiet}>Keep this screen open. Long videos are checked for the first {LONGEST} seconds.</p>
      <Button variant="secondary" onClick={onCancel}>
        Cancel
      </Button>
    </div>
  )
}

function Result({ file, sights, verdict, exercise, onAgain, onClose }: { file: File; sights: Sight[]; verdict: Good; exercise: { name: string; demo: string }; onAgain: () => void; onClose: () => void }) {
  const dispatch = useAppDispatch()
  const today = useToday()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [keep, setKeep] = useState(false)
  const [error, setError] = useState('')

  const save = async (close: () => void) => {
    const id = newId()
    try {
      if (keep) await saveVideo(id, file)
      dispatch(checksSlice.actions.saveCheck({ id, date: today, at: Date.now(), demo: exercise.demo, name: exercise.name, reps: verdict.reps, findings: verdict.findings, video: keep }))
      toast('Form check saved')
      close()
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The video could not be saved on this device.')
    }
  }

  const show = (seconds: number) => {
    const video = videoRef.current
    if (!video) return
    video.pause()
    video.currentTime = seconds
    video.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }

  return (
    <Sheet
      title={exercise.name}
      onClose={onClose}
      footer={(close) => (
        <>
          <Button variant="secondary" size="lg" onClick={onAgain}>
            Film again
          </Button>
          <Button size="lg" onClick={() => void save(close)}>
            Save
          </Button>
        </>
      )}
    >
      <div className={styles.result}>
        <FilmedSet video={file} sights={sights} from={verdict.from} videoRef={videoRef} />
        <p className={styles.verdict} role="status">
          <strong>{plural(verdict.reps, 'rep')}</strong>, {toWorkOn(verdict.findings)}
        </p>
        <Findings findings={verdict.findings} onShow={show} />
        <p className={styles.quiet}>A hint from your camera, not a coach: it cannot see everything. If something hurts, stop and ask a trainer.</p>
        <Switch label="Keep this video" hint={`On this device only, ${formatNumber(Math.max(file.size / 1e6, 1))} MB`} checked={keep} onChange={setKeep} />
        {error && (
          <p role="alert" className={styles.problem}>
            {error}
          </p>
        )}
      </div>
    </Sheet>
  )
}
