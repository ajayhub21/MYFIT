import type { DateKey } from '../../lib/dates'
import { formatLitres } from '../../lib/format'
import { useActions } from '../../state/actions'
import { useApp } from '../../state/hooks'
import { Card } from '../layout/Page'
import { Icon } from '../ui/Icon'
import { Meter } from '../ui/Meter'
import styles from './Meals.module.css'

const glasses = [250, 500, 1000]

export function WaterCard({ today }: { today: DateKey }) {
  const water = useApp((data) => data.days[today]?.water ?? 0)
  const goal = useApp((data) => data.settings.waterGoal)
  const { drink } = useActions()
  return (
    <Card title="Water">
      <p className={styles.big}>
        {formatLitres(water)} <span className="muted">of {formatLitres(goal)}</span>
      </p>
      <Meter label="Water today" value={water} max={goal} valueText={`${formatLitres(water)} of ${formatLitres(goal)}`} />
      <div className={styles.glasses}>
        {glasses.map((ml) => (
          <button key={ml} type="button" onClick={() => drink(today, ml)}>
            <Icon name="plus" size={16} /> {ml < 1000 ? `${ml} ml` : formatLitres(ml)}
          </button>
        ))}
      </div>
    </Card>
  )
}
