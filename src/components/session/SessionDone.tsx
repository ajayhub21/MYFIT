import { useEffect, useState } from 'react'
import { formatDate } from '../../lib/dates'
import { formatKg } from '../../lib/format'
import { useApp } from '../../state/hooks'
import type { Session } from '../../state/types'
import { Card } from '../layout/Page'
import { WeightSheet } from '../log/WeightSheet'
import { DayPhotos } from '../photos/DayPhotos'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import styles from './Session.module.css'
import { SessionDetails } from './SessionDetails'

/** What you see right after saving a workout. */
export function SessionDone({ session }: { session: Session }) {
  const [weighing, setWeighing] = useState(false)
  const weight = useApp((data) => data.body.find(({ date }) => date === session.date))
  useEffect(() => {
    document.title = 'Workout saved | MY FIT'
  }, [])
  return (
    <div className={`container ${styles.donePage}`}>
      <header>
        <span className={styles.seal} aria-hidden="true">
          <Icon name="check" size={34} strokeWidth={2.4} />
        </span>
        <h1>Well done</h1>
        <p>
          {session.name}, {formatDate(session.date, 'weekday')} {formatDate(session.date, 'day')}
        </p>
      </header>
      <Card title="Today’s photo">
        <p className={styles.photoHint}>One photo after every workout, in the same place and light. After a few weeks you can compare them under Progress.</p>
        <DayPhotos date={session.date} prompt="Take today’s photo" />
      </Card>
      <Card>
        <SessionDetails session={session} />
      </Card>
      <div className={styles.after}>
        <Button variant="secondary" size="lg" onClick={() => setWeighing(true)}>
          <Icon name="scale" /> {weight ? `Weight today: ${formatKg(weight.kg)}` : 'Add today’s weight'}
        </Button>
        <Button size="lg" href="#/">
          Back to the dashboard
        </Button>
      </div>
      {weighing && <WeightSheet date={session.date} onClose={() => setWeighing(false)} />}
    </div>
  )
}
