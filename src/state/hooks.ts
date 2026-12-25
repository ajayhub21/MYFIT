import { useDispatch, useSelector, useStore } from 'react-redux'
import type { Store } from './store'
import type { AppData } from './types'

export const useApp = useSelector.withTypes<AppData>()
/** Everything at once, for screens that really need it, such as a day in the calendar. */
export const useAllData = (): AppData => useApp((data) => data, { devModeChecks: { identityFunctionCheck: 'never' } })
export const useAppDispatch = useDispatch.withTypes<Store['dispatch']>()
export const useAppStore = useStore.withTypes<Store>()
