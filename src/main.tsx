import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import '@fontsource-variable/instrument-sans/wght.css'
import './styles/tokens.css'
import './styles/base.css'
import App from './App'
import { setSaveState } from './lib/saveState'
import { watchForInstall } from './offline/install'
import { startOffline } from './offline/offline'
import { load } from './state/storage'
import { createStore, keepSaved } from './state/store'

const root = document.getElementById('root')
if (!root) throw new Error('Root element #root not found')

const { data, damaged } = load()
const store = createStore(data)
keepSaved(store, setSaveState)
if (damaged) setSaveState('damaged')
watchForInstall()
startOffline()

createRoot(root).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>,
)
