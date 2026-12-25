import type { FormFinding } from '../../state/types'
import { Icon } from '../ui/Icon'
import styles from './Form.module.css'

/** What the camera check saw: first what to work on, then what went well. */
export function Findings({ findings, onShow }: { findings: readonly FormFinding[]; onShow?: (seconds: number) => void }) {
  return (
    <ul className={styles.findings}>
      {findings.map(({ rule, good, detail, at }) => (
        <li key={rule} data-good={good}>
          <span className={styles.mark}>
            <Icon name={good ? 'check' : 'arrowUpRight'} size={18} strokeWidth={2.4} label={good ? 'Good' : 'To work on'} />
          </span>
          <p>{detail}</p>
          {!good && onShow && at !== undefined && (
            <button type="button" onClick={() => onShow(at)}>
              Show me
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}
