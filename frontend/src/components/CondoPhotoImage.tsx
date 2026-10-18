import { useEffect, useState } from 'react'
import { CircularProgress } from '@mui/material'
import { fetchCondoPhotoBlob } from '../api/condoPhotos'

export function CondoPhotoImage({ url, alt, sx }: { url: string; alt: string; sx?: object }) {
  const [loaded, setLoaded] = useState<{ url: string; src?: string; failed?: boolean } | null>(null)
  useEffect(() => {
    let active = true
    let objectUrl: string | null = null
    void fetchCondoPhotoBlob(url).then((blob) => {
      if (!active) return
      objectUrl = URL.createObjectURL(blob)
      setLoaded({ url, src: objectUrl })
    }).catch(() => { if (active) setLoaded({ url, failed: true }) })
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [url])
  if (!loaded?.src || loaded.url !== url) return <div role="img" aria-label={loaded?.url === url && loaded.failed ? `${alt} unavailable` : `Loading ${alt}`} style={{ display: 'grid', placeItems: 'center', minHeight: 80, background: '#f2f3f5', ...sx }}>{loaded?.url === url && loaded.failed ? 'Photo unavailable' : <CircularProgress size={22} aria-label={`Loading ${alt}`} />}</div>
  return <img src={loaded.src} alt={alt} style={{ display: 'block', width: '100%', objectFit: 'cover', ...sx }} />
}
