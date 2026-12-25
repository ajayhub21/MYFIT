import { useState } from 'react'
import { exercises } from '../../data/exercises'
import { useReducedMotion } from '../../hooks/useMediaQuery'
import { asset } from '../../lib/asset'
import { cx } from '../../lib/cx'
import { useTheme } from '../../lib/theme'
import { Icon } from '../ui/Icon'
import styles from './Demo.module.css'

const useStage = () => (useTheme() === 'light' ? 'day' : 'night')

/** Small still picture of the 3D athlete at the hardest point of the lift. */
export function DemoThumb({ demo, className }: { demo: string | null; className?: string }) {
  const stage = useStage()
  return (
    <span className={cx(styles.thumb, className)}>
      {demo && exercises.has(demo) ? (
        <img src={asset(`demos/${demo}.${stage}.still.webp`)} alt="" width={240} height={240} loading="lazy" decoding="async" />
      ) : (
        <Icon name="question" size={22} />
      )}
    </span>
  )
}

/** The looping 3D animation of an exercise. Falls back to the GIF where animated WebP fails. */
export function DemoLoop({ demo, className }: { demo: string; className?: string }) {
  const stage = useStage()
  const reduced = useReducedMotion()
  const [asked, setAsked] = useState(false)
  const [failed, setFailed] = useState(false)
  const name = exercises.get(demo)?.name ?? 'the exercise'
  const playing = asked || !reduced
  const still = asset(`demos/${demo}.${stage}.still.webp`)

  return (
    <div className={cx(styles.loop, className)} style={{ backgroundImage: `url("${still}")` }}>
      <img
        // A fresh image for every exercise and theme, so the old one never lingers.
        key={`${demo}-${stage}-${playing}`}
        src={playing ? asset(failed ? `demos/${demo}.gif` : `demos/${demo}.${stage}.webp`) : still}
        alt={`3D animation of ${name}: the full movement from start to finish`}
        width={480}
        height={480}
        decoding="async"
        onError={() => setFailed(true)}
      />
      {!playing && (
        <button type="button" className={styles.play} onClick={() => setAsked(true)}>
          <Icon name="play" size={20} /> Play
        </button>
      )}
    </div>
  )
}
