import { useId } from 'react'
import { useToday } from '../../hooks/useToday'
import { formatNumber } from '../../lib/format'
import { healthyWeights } from '../../state/goals'
import { useSettings } from '../../state/actions'
import type { Activity, Sex } from '../../state/types'
import { TextField } from '../ui/Field'
import { Segmented } from '../ui/Segmented'
import { Stepper } from '../ui/Stepper'
import styles from './Details.module.css'

const sexes: { value: Sex; label: string }[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
]

export function AboutYou() {
  const { settings, change } = useSettings()
  const year = Number(useToday().slice(0, 4))
  return (
    <>
      <TextField label="Name" autoComplete="given-name" maxLength={40} value={settings.name} onChange={(event) => change({ name: event.target.value })} />
      <Segmented label="Sex" options={sexes} value={settings.sex} onChange={(sex) => change({ sex })} />
      <Stepper label="Age" unit="years" min={12} max={100} start={25} value={settings.born === null ? null : year - settings.born} onChange={(age) => change({ born: year - age })} />
    </>
  )
}

export function Height() {
  const { settings, change } = useSettings()
  return <Stepper label="Height" unit="cm" min={120} max={230} start={170} value={settings.height} onChange={(height) => change({ height })} />
}

export function Target() {
  const { settings, change } = useSettings()
  const range = settings.height && healthyWeights(settings.height)
  const outside = range && (settings.target > range[1] + 1 || settings.target < range[0] - 1)
  return (
    <div>
      <Stepper label="Goal weight" unit="kg" step={0.5} min={30} max={200} value={settings.target} onChange={(target) => change({ target })} />
      {range && (
        <p className={styles.hint}>
          Healthy for your height: {formatNumber(range[0])} to {formatNumber(range[1])} kg.{outside && ' Your goal is outside that.'}
        </p>
      )}
    </div>
  )
}

const activities: { value: Activity; label: string; example: string }[] = [
  { value: 'sitting', label: 'Mostly sitting', example: 'Office, college, driving' },
  { value: 'moving', label: 'On my feet', example: 'Shop, teaching, housework' },
  { value: 'heavy', label: 'Physical work', example: 'Building, farming, loading' },
]

export function DayActivity() {
  const { settings, change } = useSettings()
  const name = useId()
  return (
    <fieldset className={styles.activity}>
      <legend>Your day outside the gym</legend>
      {activities.map(({ value, label, example }) => (
        <label key={value}>
          <input type="radio" name={name} value={value} checked={settings.activity === value} onChange={() => change({ activity: value })} />
          <span>
            <strong>{label}</strong>
            {example}
          </span>
        </label>
      ))}
    </fieldset>
  )
}
