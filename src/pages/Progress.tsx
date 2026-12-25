import { useSearchParams } from 'react-router'
import { Page } from '../components/layout/Page'
import { HistoryView } from '../components/progress/HistoryView'
import { PhotosView } from '../components/progress/PhotosView'
import styles from '../components/progress/Progress.module.css'
import { StrengthView } from '../components/progress/StrengthView'
import { WeightView } from '../components/progress/WeightView'
import { Segmented } from '../components/ui/Segmented'
import { useToday } from '../hooks/useToday'

const views = [
  { value: 'weight', label: 'Weight', View: WeightView },
  { value: 'strength', label: 'Strength', View: StrengthView },
  { value: 'photos', label: 'Photos', View: PhotosView },
  { value: 'history', label: 'History', View: HistoryView },
] as const

export default function Progress() {
  const today = useToday()
  const [params, setParams] = useSearchParams()
  const { value, View } = views.find((view) => view.value === params.get('view')) ?? views[0]
  return (
    <Page title="Progress">
      <Segmented label="What to look at" hideLabel options={views} value={value} onChange={(view) => setParams({ view }, { replace: true, preventScrollReset: true })} className={styles.views} />
      <View today={today} />
    </Page>
  )
}
