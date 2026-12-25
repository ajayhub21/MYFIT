import { useState } from 'react'
import { formatDuration } from '../../lib/dates'
import { plural } from '../../lib/format'
import { doneSets } from '../../state/session'
import type { Session } from '../../state/types'
import { Button } from '../ui/Button'
import { TextArea } from '../ui/Field'
import { Sheet } from '../ui/Sheet'
import styles from './Session.module.css'

export function FinishSheet({ session, onSave, onDiscard, onClose }: { session: Session; onSave: (note: string) => void; onDiscard: () => void; onClose: () => void }) {
  const [note, setNote] = useState(session.note)
  const [length] = useState(() => (Date.now() - session.startedAt) / 1000)
  const done = doneSets(session)
  const left = session.exercises.reduce((sum, { sets }) => sum + sets.length, 0) - done

  if (!done)
    return (
      <Sheet
        title="Nothing is ticked off yet"
        size="sm"
        onClose={onClose}
        footer={(close) => (
          <>
            <Button variant="secondary" size="lg" onClick={onDiscard}>
              Cancel workout
            </Button>
            <Button size="lg" onClick={close}>
              Keep going
            </Button>
          </>
        )}
      >
        <p className={styles.lead}>Tick at least one set to save this workout. If you cancel, nothing is recorded.</p>
      </Sheet>
    )

  return (
    <Sheet
      title="Finish workout"
      size="sm"
      onClose={onClose}
      footer={
        <Button size="lg" onClick={() => onSave(note.trim())}>
          Save workout
        </Button>
      }
    >
      <div className={styles.finish}>
        <p className={styles.lead}>
          {plural(done, 'set')} in {formatDuration(length)}.{left > 0 && ` ${plural(left, 'set')} ${left === 1 ? 'is' : 'are'} not ticked off and will not be saved.`}
        </p>
        <TextArea label="How did it go?" rows={3} maxLength={2000} placeholder="Energy, sleep, what to change next time" value={note} onChange={(event) => setNote(event.target.value)} />
        <button type="button" className={styles.discard} onClick={onDiscard}>
          Cancel workout without saving
        </button>
      </div>
    </Sheet>
  )
}
