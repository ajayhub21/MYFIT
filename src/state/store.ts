import { combineReducers, configureStore, createAction } from '@reduxjs/toolkit'
import type { SaveState } from '../lib/saveState'
import { bodySlice, checksSlice, daysSlice, mealsSlice, notesSlice, routineSlice, settingsSlice, trainingSlice } from './slices'
import { pack, readData, STORAGE_KEY } from './storage'
import type { AppData } from './types'

/** Swaps in a whole set of data: a restored backup, or changes made in another tab. */
export const replaceData = createAction<AppData>('replaceData')

const slices = combineReducers({
  routine: routineSlice.reducer,
  training: trainingSlice.reducer,
  body: bodySlice.reducer,
  meals: mealsSlice.reducer,
  days: daysSlice.reducer,
  notes: notesSlice.reducer,
  checks: checksSlice.reducer,
  settings: settingsSlice.reducer,
})

const reducer: typeof slices = (state, action) => (replaceData.match(action) ? action.payload : slices(state, action))

export const createStore = (preloadedState?: AppData) => configureStore({ reducer, preloadedState })
export type Store = ReturnType<typeof createStore>

/**
 * Keeps the browser's storage up to date, a moment after each change and always before the page
 * goes away. Changes made in another tab are picked up here.
 */
export function keepSaved(store: Store, onState: (state: SaveState) => void = () => {}): () => void {
  let saved: AppData | null = localStorage.getItem(STORAGE_KEY) ? store.getState() : null
  let timer: ReturnType<typeof setTimeout> | undefined

  const save = () => {
    clearTimeout(timer)
    timer = undefined
    const data = store.getState()
    if (data === saved) return
    try {
      localStorage.setItem(STORAGE_KEY, pack(data))
      saved = data
      onState('ok')
    } catch {
      // Storage is full or blocked. Keep trying with every change, and say so.
      onState('failed')
    }
  }
  // The very first visit is worth saving too: the app counts from this day.
  if (!saved) save()
  const stop = store.subscribe(() => {
    if (store.getState() !== saved) timer ??= setTimeout(save, 200)
  })
  const onHide = () => document.visibilityState === 'hidden' && save()
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY || !event.newValue || timer) return
    try {
      saved = readData(JSON.parse(event.newValue).data)
      store.dispatch(replaceData(saved))
    } catch {
      /* the other tab wrote something unreadable: keep what is here */
    }
  }
  window.addEventListener('pagehide', save)
  document.addEventListener('visibilitychange', onHide)
  window.addEventListener('storage', onStorage)
  return () => {
    save()
    stop()
    window.removeEventListener('pagehide', save)
    document.removeEventListener('visibilitychange', onHide)
    window.removeEventListener('storage', onStorage)
  }
}

