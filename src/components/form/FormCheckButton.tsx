import { useState } from 'react'
import { filmGuides } from '../../form/guides'
import { Icon } from '../ui/Icon'
import { FormCheck } from './FormCheck'

/** Opens the camera check. Shows nothing for exercises a camera cannot judge, such as wrist curls. */
export function FormCheckButton({ exercise, className }: { exercise: { name: string; demo: string | null }; className?: string }) {
  const [open, setOpen] = useState(false)
  const { name, demo } = exercise
  if (!demo || !filmGuides.has(demo)) return null
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        <Icon name="video" size={18} /> Check my form
      </button>
      {open && <FormCheck exercise={{ name, demo }} onClose={() => setOpen(false)} />}
    </>
  )
}
