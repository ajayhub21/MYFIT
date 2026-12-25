import { plural } from '../../lib/format'
import { useApp } from '../../state/hooks'
import { groupsOf } from '../../state/plan'
import type { Workout } from '../../state/types'
import { DemoThumb } from '../exercise/Demo'
import { Icon } from '../ui/Icon'
import { Sheet } from '../ui/Sheet'
import styles from './List.module.css'

/** Pick one of the workouts. */
export function ChooseWorkoutSheet({ title, onChoose, onClose, exclude }: { title: string; onChoose: (workout: Workout) => void; onClose: () => void; exclude?: string }) {
  const workouts = useApp((data) => data.routine.workouts).filter(({ id }) => id !== exclude)
  return (
    <Sheet title={title} size="sm" onClose={onClose}>
      <ul className={styles.list}>
        {workouts.map((workout) => (
          <li key={workout.id}>
            <button type="button" className={styles.choice} onClick={() => onChoose(workout)}>
              <DemoThumb demo={workout.exercises[0]?.demo ?? null} className={styles.small} />
              <span className={styles.text}>
                <strong>{workout.name}</strong>
                <span>
                  {workout.exercises.length ? `${plural(workout.exercises.length, 'exercise')}: ${groupsOf(workout.exercises).join(', ')}` : 'No exercises yet'}
                </span>
              </span>
              <Icon name="chevronRight" />
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  )
}
