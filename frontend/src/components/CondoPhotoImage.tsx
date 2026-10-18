import { useEffect, useRef, useState } from 'react'
import { CircularProgress } from '@mui/material'
import { fetchCondoPhotoBlob } from '../api/condoPhotos'

export function CondoPhotoImage({ url, alt, sx, lazy = false }: { url: string; alt: string; sx?: object; lazy?: boolean }) {
  const [loaded, setLoaded] = useState<{ url: string; src?: string; failed?: boolean } | null>(null)
  const [visible, setVisible] = useState(!lazy)
  const placeholderRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!lazy || visible) return
    if (typeof IntersectionObserver === 'undefined') {
      queueMicrotask(() => setVisible(true))
      return
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect() }
    }, { rootMargin: '250px' })
    if (placeholderRef.current) observer.observe(placeholderRef.current)
    return () => observer.disconnect()
  }, [lazy, visible])
  useEffect(() => {
    if (!visible) return
    let active = true
    let objectUrl: string | null = null
    void fetchCondoPhotoBlob(url).then((blob) => {
      if (!active) return
      objectUrl = URL.createObjectURL(blob)
      setLoaded({ url, src: objectUrl })
    }).catch(() => { if (active) setLoaded({ url, failed: true }) })
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [url, visible])
  if (!loaded?.src || loaded.url !== url) return <div ref={placeholderRef} role="img" aria-label={loaded?.url === url && loaded.failed ? `${alt} unavailable` : `Loading ${alt}`} style={{ display: 'grid', placeItems: 'center', minHeight: 80, background: '#f2f3f5', ...sx }}>{!visible ? null : loaded?.url === url && loaded.failed ? 'Photo unavailable' : <CircularProgress size={22} aria-label={`Loading ${alt}`} />}</div>
  return <img src={loaded.src} alt={alt} loading={lazy ? 'lazy' : undefined} style={{ display: 'block', width: '100%', objectFit: 'cover', ...sx }} />
}
