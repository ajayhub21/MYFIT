import { useState } from 'react'
import { useToday } from '../../hooks/useToday'
import type { DateKey } from '../../lib/dates'
import { useActions } from '../../state/actions'
import type { Note, NoteTopic } from '../../state/types'
import { Button } from '../ui/Button'
import { TextArea } from '../ui/Field'
import { Segmented } from '../ui/Segmented'
import { Sheet } from '../ui/Sheet'
import styles from './Log.module.css'

export const topics: { value: NoteTopic; label: string }[] = [
  { value: 'workout', label: 'Workout' },
  { value: 'food', label: 'Food' },
  { value: 'general', label: 'General' },
]

export function NoteSheet({ note, date, topic = 'workout', onClose }: { note?: Note; date?: DateKey; topic?: NoteTopic; onClose: () => void }) {
  const today = useToday()
  const { saveNote, removeNote } = useActions()
  const [about, setAbout] = useState<NoteTopic>(note?.topic ?? topic)
  const [text, setText] = useState(note?.text ?? '')

  return (
    <Sheet
      title={note ? 'Edit note' : 'Add note'}
      size="sm"
      onClose={onClose}
      footer={(close) => (
        <>
          {note && (
            <Button
              variant="secondary"
              size="lg"
              onClick={() => {
                removeNote(note)
                close()
              }}
            >
              Delete
            </Button>
          )}
          <Button
            size="lg"
            disabled={!text.trim()}
            onClick={() => {
              saveNote({ id: note?.id, at: note?.at, date: note?.date ?? date ?? today, topic: about, text })
              close()
            }}
          >
            Save note
          </Button>
        </>
      )}
    >
      <div className={styles.form}>
        <Segmented label="About" options={topics} value={about} onChange={setAbout} />
        <TextArea label="Note" rows={5} maxLength={2000} autoFocus value={text} onChange={(event) => setText(event.target.value)} />
      </div>
    </Sheet>
  )
}
