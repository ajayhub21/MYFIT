import type { DateKey } from '../lib/dates'
import type { PlannedExercise, Routine, Workout, WorkoutKind } from '../state/types'
import { exercises } from './exercises'

/** Fills in a planned exercise from the library. */
export function planExercise(id: string, demo: string | null, changes: Partial<PlannedExercise> = {}): PlannedExercise {
  const guide = demo ? exercises.get(demo) : undefined
  return {
    id,
    name: guide?.name ?? 'New exercise',
    demo: guide?.id ?? null,
    group: guide?.group ?? 'Chest',
    sets: guide?.plan.sets ?? 3,
    min: guide?.plan.min ?? 8,
    max: guide?.plan.max ?? 12,
    unit: guide?.plan.unit ?? 'reps',
    perSide: guide?.plan.perSide ?? false,
    weight: null,
    weights: null,
    warmups: 0,
    drops: 0,
    rest: guide?.plan.rest ?? 90,
    notes: '',
    dropNotes: '',
    question: null,
    candidates: [],
    ...changes,
  }
}

type Entry = [demo: string, sets: number, min: number, max: number, changes?: Partial<PlannedExercise>]

const workout = (id: string, name: string, entries: Entry[], kind: WorkoutKind = 'training', notes = ''): Workout => ({
  id,
  name,
  kind,
  notes,
  exercises: entries.map(([demo, sets, min, max, changes], i) => planExercise(`${id}-${i + 1}`, demo, { sets, min, max, ...changes })),
})

/** The weekly routine as written down by its owner. Everything here can be edited in the app. */
export const startingRoutine = (since: DateKey): Routine => ({
  since,
  moves: {},
  past: {},
  week: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', null],
  workouts: [
    workout('mon', 'Chest & Triceps', [
      ['flat-barbell-bench-press', 3, 8, 10],
      ['incline-dumbbell-press', 3, 8, 12],
      ['incline-dumbbell-fly', 2, 10, 15],
      ['dumbbell-pullover', 2, 10, 12],
      ['rope-overhead-triceps-extension', 3, 10, 12],
      ['dumbbell-triceps-kickback', 2, 12, 15],
      ['rope-triceps-pushdown', 2, 10, 15],
    ]),
    workout('tue', 'Back & Biceps', [
      ['front-lat-pulldown', 3, 8, 12],
      ['seated-cable-row', 3, 8, 12],
      ['close-grip-lat-pulldown', 2, 10, 12],
      ['straight-arm-cable-pulldown', 2, 12, 15],
      ['single-arm-dumbbell-curl', 3, 10, 12],
      ['hammer-curl', 2, 10, 12],
      ['preacher-curl', 2, 10, 12],
    ]),
    workout('wed', 'Legs', [
      ['barbell-squat', 3, 8, 10],
      ['leg-press', 3, 10, 12],
      ['leg-extension', 2, 10, 15],
      ['lying-leg-curl', 3, 10, 15],
      ['lunges', 2, 10, 10],
    ]),
    workout('thu', 'Shoulders, Traps & Forearms', [
      ['overhead-shoulder-press', 3, 8, 10],
      ['dumbbell-lateral-raise', 3, 12, 15],
      ['rear-delt-raise', 3, 12, 15],
      ['rope-face-pull', 2, 12, 15],
      ['dumbbell-shrugs', 3, 10, 15],
      ['reverse-wrist-curl', 2, 12, 15],
      ['seated-wrist-curl', 2, 12, 15],
    ]),
    workout('fri', 'Upper Body Combination', [
      [
        'flat-barbell-bench-press',
        2,
        8,
        12,
        {
          name: 'Barbell Chest Press',
          question: 'Your notes call this one “Drinking barbell”. Check which lift it is, then confirm the name.',
          candidates: ['flat-barbell-bench-press', 'decline-barbell-press'],
          notes: 'The rep range is a starting point: only the 2 sets were written down.',
        },
      ],
      ['machine-chest-fly', 2, 10, 15, { notes: 'The rep range is a starting point: only the 2 sets were written down.' }],
      ['bent-over-barbell-row', 3, 8, 12],
      ['hammer-curl', 2, 10, 12],
      ['rope-cable-curl', 2, 10, 12],
      ['close-grip-bar-pushdown', 2, 10, 15, { dropNotes: 'Optional drop set after the last set: take about a quarter off the weight and keep going without rest.' }],
    ]),
    workout(
      'sat',
      'Recovery',
      [
        ['walking', 1, 15, 30],
        ['standing-forward-fold', 2, 20, 30],
        ['standing-side-reach', 2, 20, 30],
      ],
      'recovery',
      'Optional. Move gently and leave feeling better than you started.',
    ),
  ],
  unassigned: [
    planExercise('unassigned-1', null, {
      name: 'Single-Arm Cable Exercise',
      group: 'Triceps',
      sets: 2,
      min: 10,
      max: 12,
      perSide: true,
      rest: 60,
      question: 'Find the movement you mean, then add it to a day.',
      candidates: ['single-arm-cable-curl', 'single-arm-cable-pushdown', 'single-arm-cable-lateral-raise', 'single-arm-cable-row'],
    }),
  ],
})
