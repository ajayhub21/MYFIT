import { useEffect, useState } from 'react'
import { formatLitres } from '../../lib/format'
import { DAY_STARTS, NIGHT_STARTS, setThemeMode, type ThemeMode, useThemeMode } from '../../lib/theme'
import { saveAnimations, savedShare, worksOffline } from '../../offline/offline'
import { useApp, useAppDispatch } from '../../state/hooks'
import { settingsSlice } from '../../state/slices'
import type { Settings } from '../../state/types'
import { Button } from '../ui/Button'
import { Switch, TextField } from '../ui/Field'
import { Icon } from '../ui/Icon'
import { Meter } from '../ui/Meter'
import { Segmented } from '../ui/Segmented'
import { Sheet } from '../ui/Sheet'
import { Stepper } from '../ui/Stepper'
import styles from './Settings.module.css'

function useSettings() {
  const settings = useApp((data) => data.settings)
  const dispatch = useAppDispatch()
  return { settings, change: (changes: Partial<Settings>) => dispatch(settingsSlice.actions.change(changes)) }
}

export function ProfileSheet({ onClose }: { onClose: () => void }) {
  const { settings, change } = useSettings()
  return (
    <Sheet title="Profile" size="sm" onClose={onClose}>
      <div className={styles.form}>
        <TextField label="Name" autoComplete="given-name" maxLength={40} value={settings.name} onChange={(event) => change({ name: event.target.value })} />
        <Stepper label="Target body weight" unit="kg" value={settings.target} step={0.5} min={30} max={200} onChange={(target) => change({ target })} />
        <Stepper label="Water goal per day" unit="ml" value={settings.waterGoal} step={250} min={500} max={8000} onChange={(waterGoal) => change({ waterGoal })} />
        <p className={styles.hint}>That is {formatLitres(settings.waterGoal)} a day. Changes are saved as you make them.</p>
      </div>
    </Sheet>
  )
}

const modes: { value: ThemeMode; label: string }[] = [
  { value: 'auto', label: 'By time' },
  { value: 'light', label: 'Sun' },
  { value: 'dark', label: 'Moon' },
]

export function PreferencesSheet({ onClose }: { onClose: () => void }) {
  const { settings, change } = useSettings()
  const mode = useThemeMode()
  return (
    <Sheet title="Settings" size="sm" onClose={onClose}>
      <div className={styles.form}>
        <div>
          <Segmented label="Sun and moon" options={modes} value={mode} onChange={setThemeMode} />
          <p className={styles.hint}>
            By time shows the sun from {DAY_STARTS} am to {NIGHT_STARTS - 12} pm, and the moon at night.
          </p>
        </div>
        <section className={styles.group}>
          <h3>During a workout</h3>
          <Switch label="Start the rest timer by itself" hint="When you tick off a set" checked={settings.restAuto} onChange={(restAuto) => change({ restAuto })} />
          <Switch label="Sound when the rest is over" checked={settings.restSound} onChange={(restSound) => change({ restSound })} />
          <Switch label="Vibrate when the rest is over" hint="On phones that allow it" checked={settings.restVibrate} onChange={(restVibrate) => change({ restVibrate })} />
          <Switch label="Keep the screen on" checked={settings.keepAwake} onChange={(keepAwake) => change({ keepAwake })} />
        </section>
        <Offline />
      </div>
    </Sheet>
  )
}

/** The app itself always works without internet. The animations are kept once seen, or all at once here. */
function Offline() {
  const [share, setShare] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!worksOffline()) return
    let current = true
    savedShare()
      .then((saved) => current && setShare(saved))
      .catch(() => {
        /* this browser keeps no files */
      })
    return () => {
      current = false
    }
  }, [])

  const save = async () => {
    setSaving(true)
    setError('')
    try {
      await saveAnimations(setShare)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Not all animations could be saved.')
    }
    setSaving(false)
  }

  if (share === null) return null
  return (
    <section className={styles.stack}>
      <h3>Without internet</h3>
      <p>MYFIT opens and records without internet. {share < 1 ? 'An animation is kept once you have seen it, or save them all now (24 MB).' : 'All animations are saved on this device.'}</p>
      {saving && <Meter label="Saving the animations" value={share} max={1} />}
      {share < 1 && (
        <Button variant="secondary" disabled={saving} onClick={() => void save()}>
          <Icon name="download" /> {saving ? 'Saving' : 'Save all animations'}
        </Button>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </section>
  )
}

/** iPhones and iPads have no install button of their own. */
export function InstallSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Install MYFIT" size="sm" onClose={onClose}>
      <div className={styles.form}>
        <p>In Safari, tap the Share button, then Add to Home Screen. MYFIT then opens like any other app.</p>
        <p className={styles.hint}>It also keeps your data safer: Safari can clear what a website saved when you do not open it for a week.</p>
      </div>
    </Sheet>
  )
}
