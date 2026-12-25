import { useState } from 'react'
import { useToday } from '../../hooks/useToday'
import { formatDuration, relativeDay } from '../../lib/dates'
import { plural } from '../../lib/format'
import { useApp } from '../../state/hooks'
import { doneSets, newBests } from '../../state/session'
import type { Session } from '../../state/types'
import { Icon } from '../ui/Icon'
import styles from './History.module.css'
import { SessionSheet } from './SessionSheet'

/** One line for a completed workout. Tap it for every set. */
export function SessionRow({ session, showDate }: { session: Session; showDate?: boolean }) {
  const today = useToday()
  const history = useApp((data) => data.training.history)
  const [open, setOpen] = useState(false)
  const bests = newBests(session, history).length
  return (
    <>
      <button type="button" className={styles.row} onClick={() => setOpen(true)}>
        <span className={styles.icon}>
          <Icon name="dumbbell" size={20} />
        </span>
        <span className={styles.text}>
          <strong>{session.name}</strong>
          <span>
            {showDate && `${relativeDay(session.date, today)}, `}
            {plural(doneSets(session), 'set')}
            {session.endedAt && ` in ${formatDuration((session.endedAt - session.startedAt) / 1000)}`}
            {bests > 0 && `, ${plural(bests, 'new best', 'new bests')}`}
          </span>
        </span>
        <Icon name="chevronRight" />
      </button>
      {open && <SessionSheet session={session} onClose={() => setOpen(false)} />}
    </>
  )
}
