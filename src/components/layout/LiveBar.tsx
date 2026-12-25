import { Link } from 'react-router'
import { useNow } from '../../hooks/useNow'
import { formatClock } from '../../lib/dates'
import { useApp } from '../../state/hooks'
import { doneSets } from '../../state/session'
import type { Session } from '../../state/types'
import { Icon } from '../ui/Icon'
import styles from './LiveBar.module.css'

/** A way back to the running workout from every other page. */
export function LiveBar() {
  const live = useApp((data) => data.training.live)
  return live && <Running session={live.session} restEnds={live.rest?.endsAt} />
}

function Running({ session, restEnds }: { session: Session; restEnds?: number }) {
  const now = useNow()
  const resting = restEnds !== undefined && restEnds > now
  return (
    <Link to="/session" className={styles.bar}>
      <span className={styles.pulse} aria-hidden="true" />
      <span className={styles.text}>
        <strong>{session.name}</strong>
        <span>
          {resting ? `Rest ${formatClock((restEnds - now) / 1000)}` : formatClock((now - session.startedAt) / 1000)}, {doneSets(session)} of {session.planned} sets
        </span>
      </span>
      <span className={styles.go}>
        Continue <Icon name="arrowRight" size={18} />
      </span>
    </Link>
  )
}
