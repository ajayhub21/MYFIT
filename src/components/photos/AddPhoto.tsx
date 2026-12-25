import { useRef, useState } from 'react'
import { useToday } from '../../hooks/useToday'
import { type DateKey, toKey } from '../../lib/dates'
import { type Pose, removePhotos, savePhoto } from '../../lib/media'
import { toast } from '../../lib/toast'
import { Button, type ButtonProps } from '../ui/Button'
import { TextField } from '../ui/Field'
import { Icon } from '../ui/Icon'
import { Segmented } from '../ui/Segmented'
import { Sheet } from '../ui/Sheet'
import styles from './Photos.module.css'
import { BlobImage } from './Picture'

export const poses: { value: Pose; label: string }[] = [
  { value: 'front', label: 'Front' },
  { value: 'side', label: 'Side' },
  { value: 'back', label: 'Back' },
]

interface AddPhotoProps {
  /** Today when left out. */
  date?: DateKey
  /** The phone's own camera, or a picture that was taken before. */
  from?: 'camera' | 'gallery'
  children: string
  variant?: ButtonProps['variant']
  size?: ButtonProps['size']
  className?: string
}

/** Opens the phone's camera app, then asks for the pose and saves the photo on this device. */
export function AddPhoto({ date, from = 'camera', children, variant = 'secondary', size, className }: AddPhotoProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture={from === 'camera' ? 'user' : undefined}
        hidden
        aria-label={children}
        onChange={(event) => {
          setFile(event.target.files?.[0] ?? null)
          event.target.value = ''
        }}
      />
      <Button variant={variant} size={size} className={className} onClick={() => inputRef.current?.click()}>
        <Icon name={from === 'camera' ? 'camera' : 'upload'} /> {children}
      </Button>
      {file && <ReviewSheet file={file} date={date} fromGallery={from === 'gallery'} onClose={() => setFile(null)} />}
    </>
  )
}

function ReviewSheet({ file, date, fromGallery, onClose }: { file: File; date?: DateKey; fromGallery: boolean; onClose: () => void }) {
  const today = useToday()
  const taken = toKey(new Date(file.lastModified))
  const [day, setDay] = useState(date ?? (fromGallery && taken < today ? taken : today))
  const [pose, setPose] = useState<Pose>('front')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const save = async (close: () => void) => {
    setSaving(true)
    setError('')
    try {
      const { id } = await savePhoto(file, { date: day, pose })
      toast('Photo saved on this device', { label: 'Undo', run: () => void removePhotos([id]) })
      close()
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The photo could not be saved.')
      setSaving(false)
    }
  }

  return (
    <Sheet
      title="Save this photo?"
      size="sm"
      onClose={onClose}
      footer={(close) => (
        <Button size="lg" disabled={saving} onClick={() => void save(close)}>
          {saving ? 'Saving' : 'Save photo'}
        </Button>
      )}
    >
      <div className={styles.review}>
        <BlobImage blob={file} alt="The photo you just took" className={styles.preview} />
        <Segmented label="Pose" options={poses} value={pose} onChange={setPose} />
        <TextField label="Day" type="date" max={today} value={day} onChange={(event) => event.target.value && setDay(event.target.value)} />
        <p className={styles.private}>Photos stay in this browser on your device. Nothing is uploaded.</p>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </div>
    </Sheet>
  )
}
