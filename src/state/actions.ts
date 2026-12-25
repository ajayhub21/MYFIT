import { useNavigate } from 'react-router'
import type { DateKey } from '../lib/dates'
import { formatKg, formatLitres, newId } from '../lib/format'
import { toast } from '../lib/toast'
import { useApp, useAppDispatch, useAppStore } from './hooks'
import { asEaten, chosenMeal } from './meals'
import { buildSession } from './session'
import { bodySlice, checksSlice, daysSlice, notesSlice, routineSlice, settingsSlice, trainingSlice } from './slices'
import type { FormCheck, MealSlot, Note, NoteTopic, Settings, Workout } from './types'

/** What people told the app about themselves, and a way to change it. */
export function useSettings() {
  const settings = useApp((data) => data.settings)
  const dispatch = useAppDispatch()
  return { settings, change: (changes: Partial<Settings>) => dispatch(settingsSlice.actions.change(changes)) }
}

/** Things people do in the app, each with its message and a way back. */
export function useActions() {
  const dispatch = useAppDispatch()
  const store = useAppStore()
  const navigate = useNavigate()

  return {
    /** Opens the live workout. A workout that is already running is never replaced. */
    startWorkout(workout: Workout, date: DateKey) {
      const { live, history } = store.getState().training
      if (live) toast(`${live.session.name} is still running. Finish it first.`)
      else dispatch(trainingSlice.actions.startSession(buildSession(workout, date, history, Date.now())))
      void navigate('/session')
    },

    addWeight(date: DateKey, kg: number) {
      const before = store.getState().body.find((entry) => entry.date === date)
      dispatch(bodySlice.actions.weighIn({ date, kg }))
      toast(`Saved ${formatKg(kg)}`, {
        label: 'Undo',
        run: () => dispatch(before ? bodySlice.actions.weighIn(before) : bodySlice.actions.removeWeighIn(date)),
      })
    },

    drink(date: DateKey, ml: number) {
      dispatch(daysSlice.actions.drink({ date, ml }))
      toast(`Water today: ${formatLitres(store.getState().days[date].water)}`, { label: 'Undo', run: () => dispatch(daysSlice.actions.drink({ date, ml: -ml })) })
    },

    tickMeal(date: DateKey, slot: MealSlot, done: boolean) {
      dispatch(daysSlice.actions.tickMeal({ date, slot: slot.id, meal: done ? asEaten(chosenMeal(slot)) : null }))
    },

    markGym(date: DateKey, gym: boolean) {
      dispatch(daysSlice.actions.markGym({ date, gym }))
    },

    saveNote(note: { id?: string; date: DateKey; topic: NoteTopic; text: string; at?: number }) {
      dispatch(notesSlice.actions.saveNote({ ...note, id: note.id ?? newId(), at: note.at ?? Date.now(), text: note.text.trim() }))
      toast('Note saved')
    },

    removeNote(note: Note) {
      dispatch(notesSlice.actions.removeNote(note.id))
      toast('Note deleted', { label: 'Undo', run: () => dispatch(notesSlice.actions.saveNote(note)) })
    },

    saveCheck(check: Omit<FormCheck, 'at'>) {
      dispatch(checksSlice.actions.saveCheck({ ...check, at: Date.now() }))
      toast('Form check saved')
    },

    /** Changes the routine, with a message that can take it back. */
    changeRoutine(message: string, change: (dispatch: ReturnType<typeof useAppDispatch>) => void) {
      const before = store.getState().routine
      change(dispatch)
      toast(message, { label: 'Undo', run: () => dispatch(routineSlice.actions.restoreRoutine(before)) })
    },
  }
}
