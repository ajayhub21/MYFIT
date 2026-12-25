import { useEffect, useRef, useState } from 'react'
import { useToday } from '../../hooks/useToday'
import { formatDate, relativeDay } from '../../lib/dates'
import { saveFile } from '../../lib/files'
import { plural } from '../../lib/format'
import { getFile, removeVideo } from '../../lib/media'
import { toast } from '../../lib/toast'
import { toWorkOn } from '../../state/describe'
import { useAppDispatch } from '../../state/hooks'
import { checksSlice } from '../../state/slices'
import type { FormCheck } from '../../state/types'
import row from '../progress/History.module.css'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { Sheet } from '../ui/Sheet'
import { FilmedSet } from './FilmedSet'
import { Findings } from './Findings'
import styles from './Form.module.css'

/** One line for a saved form check. Tap it for the details. */
export function CheckRow({ check, showDate }: { check: FormCheck; showDate?: boolean }) {
  const today = useToday()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={row.row} onClick={() => setOpen(true)}>
        <span className={row.icon}>
          <Icon name="video" size={20} />
        </span>
        <span className={row.text}>
          <strong>Form check: {check.name}</strong>
          <span>
            {showDate && `${relativeDay(check.date, today)}, `}
            {plural(check.reps, 'rep')}, {toWorkOn(check.findings)}
          </span>
        </span>
        <Icon name="chevronRight" />
      </button>
      {open && <CheckSheet check={check} onClose={() => setOpen(false)} />}
    </>
  )
}

function CheckSheet({ check, onClose }: { check: FormCheck; onClose: () => void }) {
  const dispatch = useAppDispatch()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [video, setVideo] = useState<Blob | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!check.video) return
    let current = true
    getFile(check.id)
      .then((blob) => current && setVideo(blob ?? null))
      .catch(() => {
        /* the words stay */
      })
    return () => {
      current = false
    }
  }, [check.id, check.video])

  const show = (seconds: number) => {
    if (!videoRef.current) return
    videoRef.current.pause()
    videoRef.current.currentTime = seconds
  }

  return (
    <Sheet
      title={check.name}
      onClose={onClose}
      footer={(close) =>
        deleting ? (
          <>
            <Button variant="secondary" onClick={() => setDeleting(false)}>
              Keep
            </Button>
            <Button
              onClick={() => {
                dispatch(checksSlice.actions.removeCheck(check.id))
                if (check.video) void removeVideo(check.id)
                toast('Form check deleted')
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
            {video && (
              <Button variant="secondary" onClick={() => saveFile(video, `myfit-${check.date}-${check.demo}.${video.type.includes('webm') ? 'webm' : video.type.includes('quicktime') ? 'mov' : 'mp4'}`)}>
                <Icon name="download" /> Save video
              </Button>
            )}
          </>
        )
      }
    >
      <div className={styles.result}>
        {video && <FilmedSet video={video} videoRef={videoRef} />}
        <p className={styles.verdict}>
          <strong>{plural(check.reps, 'rep')}</strong>, {toWorkOn(check.findings)}
        </p>
        <p className={styles.quiet}>Filmed {formatDate(check.date, 'full')}</p>
        <Findings findings={check.findings} onShow={video ? show : undefined} />
      </div>
    </Sheet>
  )
}
