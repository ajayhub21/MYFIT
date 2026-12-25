import { useSyncExternalStore } from 'react'
import { getPhotos, type Photo, subscribePhotos } from '../lib/media'

/** Every saved photo, oldest first. null while they are loading. */
export const usePhotos = (): readonly Photo[] | null => useSyncExternalStore(subscribePhotos, getPhotos)
