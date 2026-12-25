import { useState } from 'react'
import { usePhotos } from '../../hooks/usePhotos'
import { type DateKey, formatDate } from '../../lib/dates'
import type { Photo } from '../../lib/media'
import type { ButtonProps } from '../ui/Button'
import { AddPhoto } from './AddPhoto'
import styles from './Photos.module.css'
import { PhotoSheet } from './PhotoSheet'
import { BlobImage } from './Picture'

/** The photos of one day, and a button that opens the camera. */
export function DayPhotos({ date, prompt, size }: { date: DateKey; prompt: string; size?: ButtonProps['size'] }) {
  const photos = usePhotos()?.filter((photo) => photo.date === date) ?? []
  const [open, setOpen] = useState<Photo | null>(null)
  return (
    <div className={styles.day}>
      {photos.length > 0 && (
        <ul className={styles.strip}>
          {photos.map((photo) => (
            <li key={photo.id}>
              <button type="button" onClick={() => setOpen(photo)}>
                <BlobImage blob={photo.thumb} alt={`Photo from ${formatDate(photo.date, 'day')}, ${photo.pose} view`} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <AddPhoto date={date} size={size}>
        {photos.length ? 'Take another photo' : prompt}
      </AddPhoto>
      {open && <PhotoSheet photo={open} onClose={() => setOpen(null)} />}
    </div>
  )
}
