import { useState } from 'react'
import { useToday } from '../../hooks/useToday'
import { type DateKey, relativeDay } from '../../lib/dates'
import { formatKg, formatSigned } from '../../lib/format'
import { useActions } from '../../state/actions'
import { useApp } from '../../state/hooks'
import { Button } from '../ui/Button'
import { TextField } from '../ui/Field'
import { Sheet } from '../ui/Sheet'
import { Stepper } from '../ui/Stepper'
import styles from './Log.module.css'

export function WeightSheet({ date, onClose }: { date?: DateKey; onClose: () => void }) {
  const today = useToday()
  const body = useApp((data) => data.body)
  const { addWeight } = useActions()
  const [day, setDay] = useState(date ?? today)
  const [typed, setTyped] = useState<number | null>(null)

  const saved = body.find((entry) => entry.date === day)
  const before = body.filter((entry) => entry.date < day).at(-1)
  const kg = typed ?? saved?.kg ?? before?.kg ?? null

  return (
    <Sheet
      title="Add weight"
      size="sm"
      onClose={onClose}
      footer={(close) => (
        <Button
          size="lg"
          disabled={kg === null}
          onClick={() => {
            if (kg !== null) addWeight(day, kg)
            close()
          }}
        >
          Save weight
        </Button>
      )}
    >
      <div className={styles.form}>
        <Stepper label="Body weight" size="lg" unit="kg" value={kg} step={0.1} min={25} max={250} start={50} onChange={setTyped} />
        <TextField
          label="Day"
          type="date"
          max={today}
          value={day}
          onChange={(event) => {
            if (!event.target.value) return
            setDay(event.target.value)
            setTyped(null)
          }}
        />
        <p className={styles.hint}>
          {before && kg !== null ? `${formatSigned(kg - before.kg)} kg since ${relativeDay(before.date, today).replace(/^[TY]/, (letter) => letter.toLowerCase())} (${formatKg(before.kg)}).` : 'Weigh yourself in the morning before eating, so the numbers compare well.'}
        </p>
      </div>
    </Sheet>
  )
}
