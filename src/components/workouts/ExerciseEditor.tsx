import { useState } from 'react'
import { exercises, groups } from '../../data/exercises'
import { formatClock } from '../../lib/dates'
import { weightStep } from '../../state/session'
import type { PlannedExercise, Unit } from '../../state/types'
import { DemoThumb } from '../exercise/Demo'
import { Button } from '../ui/Button'
import { Select, Switch, TextArea, TextField } from '../ui/Field'
import { Segmented } from '../ui/Segmented'
import { Sheet } from '../ui/Sheet'
import { Stepper } from '../ui/Stepper'
import { LibrarySheet } from './LibrarySheet'
import styles from './List.module.css'

const units: { value: Unit; label: string }[] = [
  { value: 'reps', label: 'Reps' },
  { value: 'seconds', label: 'Seconds' },
  { value: 'minutes', label: 'Minutes' },
]

/** Change anything about a planned exercise. Nothing is stored until Save. */
export function ExerciseEditor({ exercise, onSave, onClose, isNew }: { exercise: PlannedExercise; onSave: (exercise: PlannedExercise) => void; onClose: () => void; isNew?: boolean }) {
  const [draft, setDraft] = useState(exercise)
  const [picking, setPicking] = useState(false)
  const change = (changes: Partial<PlannedExercise>) => setDraft((before) => ({ ...before, ...changes }))
  const guide = draft.demo ? exercises.get(draft.demo) : undefined
  const name = draft.unit === 'reps' ? 'reps' : draft.unit

  const setSets = (sets: number) => change({ sets, weights: draft.weights && Array.from({ length: sets }, (_, i) => draft.weights?.[i] ?? draft.weights?.at(-1) ?? null) })

  return (
    <Sheet
      title={isNew ? 'New exercise' : 'Edit exercise'}
      onClose={onClose}
      footer={(close) => (
        <Button
          size="lg"
          disabled={!draft.name.trim()}
          onClick={() => {
            onSave({ ...draft, name: draft.name.trim(), max: Math.max(draft.min, draft.max), notes: draft.notes.trim(), dropNotes: draft.dropNotes.trim() })
            close()
          }}
        >
          {isNew ? 'Add exercise' : 'Save changes'}
        </Button>
      )}
    >
      <div className={styles.form}>
        <TextField label="Name" maxLength={80} value={draft.name} onChange={(event) => change({ name: event.target.value })} />
        <div className={styles.demoPick}>
          <DemoThumb demo={draft.demo} />
          <div>
            <p>{guide ? `Shows: ${guide.name}` : 'No 3D demonstration yet'}</p>
            <Button variant="secondary" size="sm" onClick={() => setPicking(true)}>
              {guide ? 'Change demonstration' : 'Choose demonstration'}
            </Button>
          </div>
        </div>

        <div className={styles.pair}>
          <Stepper label="Sets" value={draft.sets} min={1} max={20} onChange={setSets} />
          <Stepper label="Rest" unit="sec" value={draft.rest} step={15} max={900} onChange={(rest) => change({ rest })} />
          <Stepper label={`From (${name})`} value={draft.min} min={1} max={999} onChange={(min) => change({ min, max: Math.max(min, draft.max) })} />
          <Stepper label={`To (${name})`} value={draft.max} min={1} max={999} onChange={(max) => change({ max, min: Math.min(max, draft.min) })} />
        </div>
        <p className={styles.hint}>Rest of {formatClock(draft.rest)} minutes between sets.</p>

        <div>
          {draft.weights ? (
            <div className={styles.pair}>
              {draft.weights.map((weight, i) => (
                <Stepper
                  key={i}
                  label={`Target, set ${i + 1}`}
                  unit="kg"
                  value={weight}
                  step={weightStep}
                  max={1000}
                  start={10}
                  onChange={(kg) => change({ weights: draft.weights!.map((old, at) => (at === i ? kg : old)) })}
                  onClear={() => change({ weights: draft.weights!.map((old, at) => (at === i ? null : old)) })}
                />
              ))}
            </div>
          ) : (
            <Stepper label="Target weight" unit="kg" value={draft.weight} step={weightStep} max={1000} start={10} onChange={(weight) => change({ weight })} onClear={() => change({ weight: null })} />
          )}
          <Switch
            label="A different weight for each set"
            checked={draft.weights !== null}
            onChange={(on) => change(on ? { weights: Array.from({ length: draft.sets }, () => draft.weight) } : { weights: null, weight: draft.weights?.[0] ?? null })}
          />
        </div>

        <div className={styles.pair}>
          <Stepper label="Warm-up sets" value={draft.warmups} max={10} onChange={(warmups) => change({ warmups })} />
          <Stepper label="Drop sets" value={draft.drops} max={10} onChange={(drops) => change({ drops })} />
        </div>
        {(draft.drops > 0 || draft.dropNotes) && <TextArea label="Drop-set notes" rows={2} maxLength={500} value={draft.dropNotes} onChange={(event) => change({ dropNotes: event.target.value })} />}
        <TextArea label="Notes" rows={2} maxLength={1000} placeholder="Seat height, grip, anything to remember" value={draft.notes} onChange={(event) => change({ notes: event.target.value })} />

        <Select label="Muscle group" value={draft.group} onChange={(event) => change({ group: event.target.value })}>
          {[...new Set([...groups, draft.group])].map((group) => (
            <option key={group}>{group}</option>
          ))}
        </Select>
        <Segmented label="Count in" options={units} value={draft.unit} onChange={(unit) => change({ unit })} />
        <Switch label="One side at a time" hint="Reps are counted for each arm or leg" checked={draft.perSide} onChange={(perSide) => change({ perSide })} />
      </div>
      {picking && (
        <LibrarySheet
          title="Choose a demonstration"
          chosen={draft.demo ? [draft.demo] : []}
          onClose={() => setPicking(false)}
          onPick={(picked) => {
            change({ demo: picked.id, group: picked.group, ...(draft.name.trim() && draft.name !== 'New exercise' ? {} : { name: picked.name }) })
            setPicking(false)
          }}
        />
      )}
    </Sheet>
  )
}
