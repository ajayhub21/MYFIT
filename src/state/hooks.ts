import { useDispatch, useSelector, useStore } from 'react-redux'
import type { Store } from './store'
import type { AppData } from './types'

export const useApp = useSelector.withTypes<AppData>()
export const useAppDispatch = useDispatch.withTypes<Store['dispatch']>()
export const useAppStore = useStore.withTypes<Store>()
