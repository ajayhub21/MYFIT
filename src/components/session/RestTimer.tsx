import { useEffect, useEffectEvent } from 'react'
import { useNow } from '../../hooks/useNow'
import { buzz, ring } from '../../lib/alarm'
import { formatClock } from '../../lib/dates'
import { useApp, useAppDispatch } from '../../state/hooks'
import { trainingSlice } from '../../state/slices'
import type { RestTimer as Rest } from '../../state/types'
import { Meter } from '../ui/Meter'
import styles from './RestTimer.module.css'

const { rest: setRest } = trainingSlice.actions

/** Counts down between sets. Kept as an end time, so it is still right after the phone was locked. */
export function RestTimer({ rest, next }: { rest: Rest; next: string }) {
  const dispatch = useAppDispatch()
  const { restSound, restVibrate } = useApp((data) => data.settings)
  const now = useNow()
  // Rounded up, so it reads 1:30 at the start and reaches 0:00 exactly at the end.
  const left = Math.max(0, Math.ceil((rest.endsAt - now) / 1000))

  const finish = useEffectEvent(() => {
    // Coming back to the app long after the rest was over needs no alarm.
    if (Date.now() - rest.endsAt < 3000) {
      if (restSound) ring()
      if (restVibrate) buzz()
    }
    dispatch(setRest(null))
  })

  useEffect(() => {
    const timer = setTimeout(() => finish(), Math.max(0, rest.endsAt - Date.now()))
    return () => clearTimeout(timer)
  }, [rest.endsAt])

  const adjust = (seconds: number) => dispatch(setRest({ endsAt: Math.max(Date.now(), rest.endsAt + seconds * 1000), total: Math.max(5, rest.total + seconds) }))

  return (
    <section aria-label="Rest timer" className={styles.rest}>
      <Meter label="Rest" value={left} max={rest.total} valueText={`${left} seconds left`} className={styles.meter} />
      <div className={styles.row}>
        <p>
          <strong role="timer">{formatClock(left)}</strong>
          <span>{next}</span>
        </p>
        <button type="button" onClick={() => adjust(-15)} aria-label="15 seconds less">
          −15
        </button>
        <button type="button" onClick={() => adjust(15)} aria-label="15 seconds more">
          +15
        </button>
        <button type="button" className={styles.skip} onClick={() => dispatch(setRest(null))}>
          Skip
        </button>
      </div>
    </section>
  )
}
