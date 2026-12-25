import { type ImgHTMLAttributes, useEffect, useRef, useState } from 'react'
import { getFile, type Photo } from '../../lib/media'

/** Shows a picture that is in memory instead of at an address. */
export function BlobImage({ blob, alt, ...image }: { blob: Blob; alt: string } & ImgHTMLAttributes<HTMLImageElement>) {
  const ref = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const url = URL.createObjectURL(blob)
    if (ref.current) ref.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [blob])
  return <img ref={ref} alt={alt} decoding="async" {...image} />
}

/** The saved photo in full size. The small version shows until it is there. */
export function FullPhoto({ photo, alt, className }: { photo: Photo; alt: string; className?: string }) {
  const [full, setFull] = useState<{ id: string; blob: Blob } | null>(null)
  useEffect(() => {
    let current = true
    getFile(photo.id)
      .then((blob) => current && blob && setFull({ id: photo.id, blob }))
      .catch(() => {
        /* the small version stays */
      })
    return () => {
      current = false
    }
  }, [photo.id])
  return <BlobImage blob={full?.id === photo.id ? full.blob : photo.thumb} alt={alt} width={photo.width} height={photo.height} className={className} />
}
