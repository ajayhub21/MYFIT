import { startingMeals } from '../data/meals'
import { addDays, type DateKey, daysBetween, weekdayOf } from '../lib/dates'
import { asEaten, chosenMeal } from '../state/meals'
import { daysToClose, planFor } from '../state/plan'
import { buildSession } from '../state/session'
import { readData } from '../state/storage'
import type { AppData, DayLog, Session } from '../state/types'

const at = (date: DateKey, hours: number, minutes = 0) => new Date(`${date}T00:00:00`).getTime() + (hours * 60 + minutes) * 60_000

/** Rough starting weights in kilograms for someone in their first months at the gym. */
const starts: Record<string, number> = { Chest: 20, Triceps: 12.5, Back: 25, Biceps: 10, Legs: 40, Quads: 40, Shoulders: 12.5, Traps: 15, Forearms: 10 }

/** Eight weeks of believable training, weigh-ins, meals and notes that end the day before `today`. */
export function sampleData(today: DateKey, weeks = 8): AppData {
  const since = addDays(today, -7 * weeks)
  const data = readData({ routine: { since }, settings: { welcomed: true, name: 'Alex', sex: 'male', born: Number(today.slice(0, 4)) - 24, height: 170, activity: 'sitting', target: 65 } })
  const history: Session[] = []
  const days: Record<DateKey, DayLog> = {}
  const { slots } = startingMeals()

  for (let date = since; date < today; date = addDays(date, 1)) {
    const day = daysBetween(since, date)
    const { workout } = planFor(data.routine, date)
    // A missed day now and then, and Saturday recovery every other week.
    const missed = day % 17 === 6 || (workout?.kind === 'recovery' && day % 14 > 6)
    if (workout && !missed) {
      const session = buildSession(workout, date, [], at(date, 6, 10))
      session.exercises.forEach((exercise, i) => {
        // The same exercise weighs the same on every day it is done.
        const base = (starts[exercise.group] ?? 15) + (exercise.name.length % 4) * 2.5
        const week = Math.floor(day / 7)
        exercise.sets.forEach((set, j) => {
          if (exercise.unit === 'reps') set.weight = base + Math.floor(week / 2) * 2.5
          set.amount = exercise.unit === 'reps' ? Math.min(exercise.max, exercise.min + (week % 2) * 2 - (j > 1 ? 1 : 0)) : exercise.min
          set.done = !(day % 11 === 3 && i === session.exercises.length - 1)
        })
        exercise.sets = exercise.sets.filter(({ done }) => done)
      })
      session.endedAt = session.startedAt + (52 + (day % 5) * 4) * 60_000
      if (day % 12 === 0) session.note = 'Slept well, felt strong today.'
      history.push(session)
    }
    const eaten = slots.filter((slot, i) => !(slot.optional && day % 2) && !((day + i) % 9 === 4))
    days[date] = { eaten: Object.fromEntries(eaten.map((slot) => [slot.id, asEaten(chosenMeal(slot))])), extras: [], water: 1750 + (day % 5) * 250, gym: false }
  }

  // Monday and Thursday mornings: about 0.3 kg a week, with the ups and downs a scale shows.
  const body = Array.from({ length: 7 * weeks }, (_, i) => addDays(since, i))
    .filter((date) => [0, 3].includes(weekdayOf(date)))
    .map((date, i) => ({ date, kg: Math.round((55.4 + (daysBetween(since, date) / 7) * 0.31 + [0, 0.2, -0.15, 0.1, -0.05][i % 5]) * 10) / 10 }))

  return {
    ...data,
    routine: { ...data.routine, past: daysToClose(data.routine, today) },
    training: { live: null, history },
    body,
    days,
    notes: [
      { id: 'note-1', date: addDays(today, -9), at: at(addDays(today, -9), 7, 30), topic: 'workout', text: 'Lower the seat by one notch on the lat pulldown.' },
      { id: 'note-2', date: addDays(today, -4), at: at(addDays(today, -4), 13, 5), topic: 'food', text: 'Curd rice at lunch sat better than sambar rice before leg day.' },
    ],
  }
}
