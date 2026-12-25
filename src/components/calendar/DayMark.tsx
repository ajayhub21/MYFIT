import type { DayRecord, DayStatus } from '../../state/plan'
import { Icon } from '../ui/Icon'
import styles from './DayMark.module.css'

export const statusNames: Record<DayStatus, string> = {
  trained: 'Gym day',
  recovered: 'Recovery done',
  missed: 'Missed',
  planned: 'Planned',
  optional: 'Optional recovery',
  rest: 'Rest',
  blank: '',
}

/** One mark per kind of day. Shape and symbol differ, not only the colour. */
export function DayMark({ status, size = 28 }: { status: DayStatus; size?: number }) {
  return (
    <span className={styles.mark} data-status={status} style={{ width: size, height: size }} aria-hidden="true">
      {(status === 'trained' || status === 'recovered') && <Icon name="check" size={size * 0.58} strokeWidth={2.6} />}
      {status === 'missed' && <Icon name="close" size={size * 0.46} strokeWidth={2.2} />}
    </span>
  )
}

/** What a day was or will be, in words. */
export function describeDay({ status, plan, sessions }: DayRecord): string {
  if (sessions.length) return `${sessions.map(({ name }) => name).join(' and ')}, done`
  if (status === 'trained') return 'Gym day'
  if (status === 'missed') return `${plan.name}, missed`
  if (status === 'planned') return `${plan.name}, planned`
  if (status === 'optional') return `${plan.name}, optional`
  return statusNames[status] || 'No record'
}
