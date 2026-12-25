import { useState } from 'react'
import { useNavigate } from 'react-router'
import type { DateKey } from '../../lib/dates'
import { useActions } from '../../state/actions'
import { useApp } from '../../state/hooks'
import { planFor } from '../../state/plan'
import { MealSheet } from '../log/MealSheet'
import { NoteSheet } from '../log/NoteSheet'
import { WeightSheet } from '../log/WeightSheet'
import { Icon, type IconName } from '../ui/Icon'
import { ChooseWorkoutSheet } from '../workouts/ChooseWorkoutSheet'
import styles from './QuickActions.module.css'

type Open = 'workout' | 'weight' | 'meal' | 'note' | null

export function QuickActions({ today }: { today: DateKey }) {
  const [open, setOpen] = useState<Open>(null)
  const { startWorkout, drink } = useActions()
  const navigate = useNavigate()
  const live = useApp((data) => data.training.live !== null)
  const doneToday = useApp((data) => data.training.history.some(({ date }) => date === today))
  const workout = useApp((data) => planFor(data.routine, today).workout)
  const close = () => setOpen(null)

  const start = () => {
    if (live) void navigate('/session')
    else if (workout?.exercises.length && !doneToday) startWorkout(workout, today)
    else setOpen('workout')
  }

  const actions: { label: string; icon: IconName; run: () => void }[] = [
    { label: live ? 'Continue workout' : 'Start workout', icon: 'dumbbell', run: start },
    { label: 'Add weight', icon: 'scale', run: () => setOpen('weight') },
    { label: 'Log a meal', icon: 'bowl', run: () => setOpen('meal') },
    { label: 'Add a note', icon: 'note', run: () => setOpen('note') },
    { label: 'Drink 250 ml', icon: 'drop', run: () => drink(today, 250) },
  ]

  return (
    <section aria-label="Quick actions" className={styles.actions}>
      {actions.map(({ label, icon, run }) => (
        <button key={label} type="button" onClick={run}>
          <Icon name={icon} size={24} />
          <span>{label}</span>
        </button>
      ))}
      {open === 'weight' && <WeightSheet onClose={close} />}
      {open === 'meal' && <MealSheet onClose={close} />}
      {open === 'note' && <NoteSheet onClose={close} />}
      {open === 'workout' && (
        <ChooseWorkoutSheet
          title="Start a workout"
          onClose={close}
          onChoose={(chosen) => {
            close()
            startWorkout(chosen, today)
          }}
        />
      )}
    </section>
  )
}
