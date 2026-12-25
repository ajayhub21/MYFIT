import { useState, useSyncExternalStore } from 'react'
import { usePhotos } from '../../hooks/usePhotos'
import { type DateKey, daysBetween, formatDate, relativeDay } from '../../lib/dates'
import { formatKg, plural } from '../../lib/format'
import { type Photo, photosBlocked, type Pose, subscribePhotos } from '../../lib/media'
import { poses } from '../../state/describe'
import { useApp } from '../../state/hooks'
import { Card, Empty } from '../layout/Page'
import { AddPhoto } from '../photos/AddPhoto'
import photoStyles from '../photos/Photos.module.css'
import { PhotoSheet } from '../photos/PhotoSheet'
import { BlobImage, FullPhoto } from '../photos/Picture'
import { Select } from '../ui/Field'
import { Segmented } from '../ui/Segmented'
import styles from './Progress.module.css'

export function PhotosView({ today }: { today: DateKey }) {
  const photos = usePhotos()
  const blocked = useSyncExternalStore(subscribePhotos, photosBlocked)
  const body = useApp((data) => data.body)
  const [open, setOpen] = useState<Photo | null>(null)
  const weightOn = (date: DateKey) => body.filter((entry) => entry.date <= date).at(-1)?.kg

  if (!photos) return null
  const buttons = (
    <div className={photoStyles.buttons}>
      <AddPhoto variant="primary">Take today’s photo</AddPhoto>
      <AddPhoto from="gallery">Choose from gallery</AddPhoto>
    </div>
  )

  if (!photos.length)
    return (
      <Card title="Progress photos">
        {blocked ? (
          <Empty>This browser does not let the app store photos. Private windows often block it: open MY FIT in a normal window.</Empty>
        ) : (
          <Empty action={buttons}>Take one photo after each workout, in the same place and the same light. In a few weeks you will see a difference the mirror hides. Photos stay on this device.</Empty>
        )}
      </Card>
    )

  return (
    <div className={styles.columns}>
      {photos.length > 1 && <Compare photos={photos} weightOn={weightOn} />}
      <Card title={plural(photos.length, 'photo')} className={styles.side}>
        {buttons}
        <ul className={`${photoStyles.grid} ${styles.photos}`}>
          {[...photos].reverse().map((photo) => {
            const kg = weightOn(photo.date)
            return (
              <li key={photo.id}>
                <button type="button" onClick={() => setOpen(photo)}>
                  <BlobImage blob={photo.thumb} alt={`Photo from ${formatDate(photo.date, 'full')}, ${photo.pose} view`} loading="lazy" />
                </button>
                <p>
                  {relativeDay(photo.date, today)}
                  <span>
                    {poses.find(({ value }) => value === photo.pose)!.label}
                    {kg !== undefined && `, ${formatKg(kg)}`}
                  </span>
                </p>
              </li>
            )
          })}
        </ul>
        <p className={styles.caption}>Photos stay in this browser on your device. A backup can include them.</p>
      </Card>
      {open && <PhotoSheet photo={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

/** Two photos of the same pose side by side: the first and the latest, unless others are chosen. */
function Compare({ photos, weightOn }: { photos: readonly Photo[]; weightOn: (date: DateKey) => number | undefined }) {
  const count = (pose: Pose) => photos.filter((photo) => photo.pose === pose).length
  const possible = poses.filter(({ value }) => count(value) > 1)
  const [asked, setAsked] = useState<Pose | null>(null)
  const [ids, setIds] = useState<{ before?: string; after?: string }>({})
  const pose = possible.find(({ value }) => value === asked)?.value ?? possible[0]?.value
  if (!pose) return null

  const same = photos.filter((photo) => photo.pose === pose)
  const before = same.find(({ id }) => id === ids.before) ?? same[0]
  const after = same.find(({ id }) => id === ids.after) ?? same.at(-1)!
  const [kgBefore, kgAfter] = [weightOn(before.date), weightOn(after.date)]

  const side = (label: string, photo: Photo, kg: number | undefined, choose: (id: string) => void) => (
    <figure>
      <FullPhoto photo={photo} alt={`${label}: ${formatDate(photo.date, 'full')}`} />
      <figcaption>{kg === undefined ? 'No weight yet' : <strong>{formatKg(kg)}</strong>}</figcaption>
      <Select label={label} value={photo.id} onChange={(event) => choose(event.target.value)}>
        {same.map(({ id, date }) => (
          <option key={id} value={id}>
            {formatDate(date, 'short')}
          </option>
        ))}
      </Select>
    </figure>
  )

  return (
    <Card title="Before and after">
      {possible.length > 1 && (
        <Segmented
          label="Pose"
          hideLabel
          options={possible}
          value={pose}
          onChange={(value) => {
            setAsked(value)
            setIds({})
          }}
          className={styles.range}
        />
      )}
      <div className={photoStyles.compare}>
        {side('Before', before, kgBefore, (id) => setIds({ ...ids, before: id }))}
        {side('After', after, kgAfter, (id) => setIds({ ...ids, after: id }))}
      </div>
      <p className={styles.caption}>{plural(Math.abs(daysBetween(before.date, after.date)), 'day')} apart.</p>
    </Card>
  )
}
