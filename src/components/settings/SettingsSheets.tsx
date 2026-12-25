import { useEffect, useState } from 'react'
import { useGoal } from '../../hooks/useGoal'
import { formatLitres, formatNumber } from '../../lib/format'
import { DAY_STARTS, NIGHT_STARTS, setThemeMode, type ThemeMode, useThemeMode } from '../../lib/theme'
import { saveAnimations, savedShare, worksOffline } from '../../offline/offline'
import { useSettings } from '../../state/actions'
import { Button } from '../ui/Button'
import { Switch } from '../ui/Field'
import { Icon } from '../ui/Icon'
import { Meter } from '../ui/Meter'
import { Segmented } from '../ui/Segmented'
import { Sheet } from '../ui/Sheet'
import { Stepper } from '../ui/Stepper'
import { AboutYou, DayActivity, Height, Target } from './Details'
import styles from './Settings.module.css'

export function ProfileSheet({ onClose }: { onClose: () => void }) {
  const { settings, change } = useSettings()
  const goal = useGoal()
  return (
    <Sheet title="Profile" size="sm" onClose={onClose}>
      <div className={styles.form}>
        {goal.own ? (
          <p className={styles.goal}>
            Your daily goal is <strong>{formatNumber(goal.kcal)} kcal</strong> and <strong>{formatNumber(goal.protein)} g protein</strong>, from these details and your last weigh-in.
          </p>
        ) : (
          <p className={styles.goal}>With your sex, age and a weigh-in, the app works out how much you need to eat a day.</p>
        )}
        <AboutYou />
        <Height />
        <Target />
        <DayActivity />
        <div>
          <Stepper label="Water goal per day" unit="ml" value={settings.waterGoal} step={250} min={500} max={8000} onChange={(waterGoal) => change({ waterGoal })} />
          <p className={styles.hint}>That is {formatLitres(settings.waterGoal)} a day. Changes are saved as you make them.</p>
        </div>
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
      <p>MY FIT opens and records without internet. {share < 1 ? 'An animation is kept once you have seen it, or save them all now (24 MB).' : 'All animations are saved on this device.'}</p>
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
    <Sheet title="Install MY FIT" size="sm" onClose={onClose}>
      <div className={styles.form}>
        <p>In Safari, tap the Share button, then Add to Home Screen. MY FIT then opens like any other app.</p>
        <p className={styles.hint}>It also keeps your data safer: Safari can clear what a website saved when you do not open it for a week.</p>
      </div>
    </Sheet>
  )
}
