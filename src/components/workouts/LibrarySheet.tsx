import { useState } from 'react'
import { type ExerciseGuide, exerciseList, groups } from '../../data/exercises'
import { muscleNames } from '../../data/muscles'
import { DemoThumb } from '../exercise/Demo'
import { Button } from '../ui/Button'
import { TextField } from '../ui/Field'
import { Icon } from '../ui/Icon'
import { Sheet } from '../ui/Sheet'
import styles from './List.module.css'

interface LibrarySheetProps {
  title: string
  onPick: (guide: ExerciseGuide) => void
  onClose: () => void
  /** Ids to show as already chosen. */
  chosen?: readonly string[]
  /** Offers an exercise that is not in the library. */
  onCustom?: (name: string) => void
}

/** The exercise library: every movement that has a 3D demonstration. */
export function LibrarySheet({ title, onPick, onClose, chosen = [], onCustom }: LibrarySheetProps) {
  const [search, setSearch] = useState('')
  const [group, setGroup] = useState<string | null>(null)
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  const found = exerciseList.filter((guide) => {
    const text = [guide.name, guide.group, guide.gear, ...guide.primary.map((id) => muscleNames[id])].join(' ').toLowerCase()
    return (!group || guide.group === group) && words.every((word) => text.includes(word))
  })

  return (
    <Sheet title={title} onClose={onClose}>
      <TextField label="Search" type="search" placeholder="Curl, back, dumbbell…" value={search} onChange={(event) => setSearch(event.target.value)} />
      <div className={styles.filters} role="group" aria-label="Muscle group">
        {[null, ...groups].map((name) => (
          <button key={name ?? 'all'} type="button" className={styles.chip} aria-pressed={group === name} onClick={() => setGroup(name)}>
            {name ?? 'All'}
          </button>
        ))}
      </div>
      <ul className={styles.list}>
        {found.map((guide) => {
          const picked = chosen.includes(guide.id)
          return (
            <li key={guide.id}>
              <button type="button" className={styles.choice} aria-pressed={picked} onClick={() => onPick(guide)}>
                <DemoThumb demo={guide.id} className={styles.small} />
                <span className={styles.text}>
                  <strong>{guide.name}</strong>
                  <span>{guide.primary.map((id) => muscleNames[id]).join(', ')}</span>
                </span>
                <Icon name={picked ? 'check' : 'plus'} size={20} />
              </button>
            </li>
          )
        })}
      </ul>
      {!found.length && <p className={styles.hint}>Nothing in the library matches “{search}”.</p>}
      {onCustom && (
        <Button variant="secondary" onClick={() => onCustom(search.trim())} style={{ marginTop: 'var(--space-5)' }}>
          <Icon name="plus" /> {search.trim() && !found.length ? `Add “${search.trim()}” as my own` : 'Add my own exercise'}
        </Button>
      )}
    </Sheet>
  )
}
