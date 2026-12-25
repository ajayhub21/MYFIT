import { useRef, useState } from 'react'
import { formatDate, toKey } from '../../lib/dates'
import { saveFile } from '../../lib/files'
import { plural } from '../../lib/format'
import { removePhotos, restorePhotos } from '../../lib/media'
import { toast } from '../../lib/toast'
import { makeBackup, openBackup } from '../../state/backup'
import { useApp, useAppDispatch, useAppStore } from '../../state/hooks'
import { settingsSlice } from '../../state/slices'
import { restoreBackup } from '../../state/storage'
import { replaceData } from '../../state/store'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { Sheet } from '../ui/Sheet'
import styles from './Settings.module.css'

const reason = (problem: unknown, fallback: string) => (problem instanceof Error ? problem.message : fallback)

export function BackupSheet({ onClose }: { onClose: () => void }) {
  const store = useAppStore()
  const dispatch = useAppDispatch()
  const last = useApp((data) => data.settings.lastBackup)
  const workouts = useApp((data) => data.training.history.length)
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState<'packing' | 'restoring' | null>(null)
  const [error, setError] = useState('')

  const download = async () => {
    setBusy('packing')
    setError('')
    try {
      dispatch(settingsSlice.actions.change({ lastBackup: Date.now() }))
      const { file, name } = await makeBackup(store.getState())
      saveFile(file, name)
    } catch (problem) {
      dispatch(settingsSlice.actions.change({ lastBackup: last }))
      setError(reason(problem, 'The backup could not be made. Please try again.'))
    }
    setBusy(null)
  }

  const restore = async (file: File) => {
    setBusy('restoring')
    setError('')
    try {
      const backup = await openBackup(file)
      const added = await restorePhotos(backup.photos)
      const before = store.getState()
      dispatch(replaceData(restoreBackup(before, backup.data)))
      toast(`Backup restored, with ${plural(backup.data.training.history.length, 'workout')}${backup.photos.length ? ` and ${plural(backup.photos.length, 'photo')}` : ''}`, {
        label: 'Undo',
        run: () => {
          dispatch(replaceData(before))
          void removePhotos(added)
        },
      })
      fileRef.current?.closest('dialog')?.close()
    } catch (problem) {
      setError(reason(problem, 'This file could not be read.'))
      setBusy(null)
    }
  }

  return (
    <Sheet title="Backup" size="sm" onClose={onClose}>
      <div className={styles.form}>
        <section className={styles.stack}>
          <p>Everything you record stays in this browser, on this device. Download a backup now and then, and before changing phones or clearing browser data.</p>
          <Button disabled={busy !== null} onClick={() => void download()}>
            <Icon name="download" /> {busy === 'packing' ? 'Packing' : 'Download backup'}
          </Button>
          <p>
            {last ? `Last backup: ${formatDate(toKey(new Date(last)), 'full')}.` : 'No backup yet.'} {plural(workouts, 'completed workout')} on this device.
          </p>
          <p>Your photos are in the backup. Filmed sets are not: save a video you want to keep from its form check.</p>
        </section>
        <section className={styles.stack}>
          <h3>Restore</h3>
          <p>Your routine, meal plan and settings are replaced by the backup. Workouts, weights, meals, notes and photos are combined, so nothing you recorded is lost.</p>
          <input
            ref={fileRef}
            type="file"
            accept=".json,.zip,application/json,application/zip"
            aria-label="Backup file"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void restore(file)
            }}
          />
          <Button variant="secondary" disabled={busy !== null} onClick={() => fileRef.current?.click()}>
            <Icon name="upload" /> {busy === 'restoring' ? 'Restoring' : 'Choose a backup file'}
          </Button>
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
        </section>
      </div>
    </Sheet>
  )
}
