import { useState } from 'react'
import { usePhotos } from '../../hooks/usePhotos'
import { useToday } from '../../hooks/useToday'
import { formatDate, relativeDay } from '../../lib/dates'
import { saveFile } from '../../lib/files'
import { formatKg } from '../../lib/format'
import { changePhoto, getFile, type Photo, removePhotos } from '../../lib/media'
import { toast } from '../../lib/toast'
import { poses } from '../../state/describe'
import { useApp } from '../../state/hooks'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { Segmented } from '../ui/Segmented'
import { Sheet } from '../ui/Sheet'
import styles from './Photos.module.css'
import { FullPhoto } from './Picture'

/** One photo in full size, with the ones before and after it. */
export function PhotoSheet({ photo: first, onClose }: { photo: Photo; onClose: () => void }) {
  const today = useToday()
  const photos = usePhotos() ?? []
  const body = useApp((data) => data.body)
  const [id, setId] = useState(first.id)
  const [deleting, setDeleting] = useState(false)
  const at = photos.findIndex((photo) => photo.id === id)
  const photo = photos[at] ?? first
  const weight = body.filter(({ date }) => date <= photo.date).at(-1)
  const pose = poses.find(({ value }) => value === photo.pose)!.label

  const turn = (step: 1 | -1) => (
    <button type="button" className={styles.turn} disabled={!photos[at + step]} onClick={() => setId(photos[at + step].id)} aria-label={step === 1 ? 'Next photo' : 'Previous photo'}>
      <Icon name={step === 1 ? 'chevronRight' : 'chevronLeft'} size={24} />
    </button>
  )

  return (
    <Sheet
      title={`${relativeDay(photo.date, today)}, ${pose.toLowerCase()}`}
      onClose={onClose}
      footer={(close) =>
        deleting ? (
          <>
            <Button variant="secondary" onClick={() => setDeleting(false)}>
              Keep
            </Button>
            <Button
              onClick={() => {
                void removePhotos([photo.id]).then(() => toast('Photo deleted'))
                close()
              }}
            >
              Delete for good
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={() => setDeleting(true)}>
              <Icon name="trash" /> Delete
            </Button>
            <Button variant="secondary" onClick={() => void getFile(photo.id).then((blob) => saveFile(blob ?? photo.thumb, `myfit-${photo.date}-${photo.pose}.jpg`))}>
              <Icon name="download" /> Save a copy
            </Button>
          </>
        )
      }
    >
      <div className={styles.review}>
        <div className={styles.stage}>
          <FullPhoto photo={photo} alt={`Progress photo from ${formatDate(photo.date, 'full')}, ${pose.toLowerCase()} view`} className={styles.full} />
          {photos.length > 1 && (
            <>
              {turn(-1)}
              {turn(1)}
            </>
          )}
        </div>
        <p className={styles.private}>
          {formatDate(photo.date, 'full')}
          {weight && `, at ${formatKg(weight.kg)}`}
        </p>
        <Segmented label="Pose" options={poses} value={photo.pose} onChange={(value) => void changePhoto(photo, { pose: value })} />
      </div>
    </Sheet>
  )
}
