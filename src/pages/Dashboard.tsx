import { MealsCard } from '../components/dashboard/MealsCard'
import { Overview } from '../components/dashboard/Overview'
import { QuickActions } from '../components/dashboard/QuickActions'
import { TodayCard } from '../components/dashboard/TodayCard'
import { Page } from '../components/layout/Page'
import { useToday } from '../hooks/useToday'
import { formatDate } from '../lib/dates'
import styles from './Dashboard.module.css'

export default function Dashboard() {
  const today = useToday()
  return (
    <Page
      title="Dashboard"
      heading={
        <>
          {formatDate(today, 'weekday')} <span className="muted">{formatDate(today, 'day')}</span>
        </>
      }
      className={styles.layout}
    >
      <TodayCard today={today} />
      <QuickActions today={today} />
      <MealsCard today={today} />
      <Overview today={today} />
    </Page>
  )
}
