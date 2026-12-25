import type { DayStatus } from '../../state/plan'
import { Icon } from '../ui/Icon'
import styles from './DayMark.module.css'

/** One mark per kind of day. Shape and symbol differ, not only the colour. */
export function DayMark({ status, size = 28 }: { status: DayStatus; size?: number }) {
  return (
    <span className={styles.mark} data-status={status} style={{ width: size, height: size }} aria-hidden="true">
      {(status === 'trained' || status === 'recovered') && <Icon name="check" size={size * 0.58} strokeWidth={2.6} />}
      {status === 'missed' && <Icon name="close" size={size * 0.46} strokeWidth={2.2} />}
    </span>
  )
}
