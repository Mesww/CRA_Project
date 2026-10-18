import { useState, type ChangeEvent } from 'react'
import { Alert, Box, Button, Card, CardContent, Stack, Typography } from '@mui/material'
import type { CondoListing, CondoPhoto } from '../api/types'
import { fetchCondo } from '../api/client'
import { removeCondoPhoto, reorderCondoPhotos, replaceCondoPhoto, setCondoPhotoCover, uploadCondoPhoto } from '../api/condoPhotos'
import { ApiError } from '../api/types'
import { CondoPhotoImage } from './CondoPhotoImage'

const acceptedTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
const maxBytes = 10 * 1024 * 1024

export function CondoPhotoManager({ listing, onListingChange }: { listing: CondoListing; onListingChange: (listing: CondoListing) => void }) {
  const [busy, setBusy] = useState(false)
  const [previewVersion, setPreviewVersion] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const photos: CondoPhoto[] = listing.photos ?? []
  const validate = (file: File) => {
    if (!acceptedTypes.has(file.type)) return 'Choose a JPEG, PNG, or WebP image.'
    if (file.size > maxBytes) return 'Each original photo must be 10 MB or smaller.'
    return null
  }
  const refresh = async () => onListingChange(await fetchCondo(listing.id, undefined, true))
  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true); setError(null); setNotice(null)
    try { await action(); setPreviewVersion((version) => version + 1); await refresh(); setNotice(success) }
    catch (caught) { setError(caught instanceof ApiError ? caught.message : 'Unable to update listing photos.') }
    finally { setBusy(false) }
  }
  const addPhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    const invalid = validate(file)
    if (invalid) { setError(invalid); return }
    if (photos.length >= 12) { setError('A listing can have up to 12 photos.'); return }
    await run(() => uploadCondoPhoto(listing.id, file), 'Photo uploaded.')
  }
  const replacePhoto = (photo: CondoPhoto) => async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget; const file = input.files?.[0]; input.value = ''
    if (!file) return
    const invalid = validate(file); if (invalid) { setError(invalid); return }
    await run(() => replaceCondoPhoto(listing.id, photo.id, file), 'Photo replaced.')
  }
  const reorder = (index: number, step: number) => {
    const target = index + step
    if (target < 0 || target >= photos.length) return
    const next = [...photos]; [next[index], next[target]] = [next[target], next[index]]
    void run(() => reorderCondoPhotos(listing.id, next.map((photo) => photo.id)), 'Photo order saved.')
  }
  return <Card><CardContent sx={{ p: { xs: 2, sm: 3 } }}>
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between' }}>
      <Box><Typography variant="h6">Listing photos</Typography><Typography variant="body2" color="text.secondary">JPEG, PNG, or WebP. Maximum 10 MB each and 12 photos.</Typography></Box>
      <Button component="label" variant="contained" disabled={busy || photos.length >= 12}>Add photo<input hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { void addPhoto(event) }} /></Button>
    </Stack>
    {error ? <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert> : null}{notice ? <Alert severity="success" sx={{ mt: 2 }}>{notice}</Alert> : null}
    {photos.length === 0 ? <Typography color="text.secondary" sx={{ mt: 2 }}>No photos added yet.</Typography> : <Stack spacing={1.5} sx={{ mt: 2 }}>
      {photos.map((photo, index) => <Box key={photo.id} sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap', p: 1, border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
        <CondoPhotoImage key={`${photo.id}:${previewVersion}`} url={photo.url} alt={`Listing photo ${index + 1}`} sx={{ width: 112, height: 76, borderRadius: 1 }} />
        <Stack sx={{ flex: 1, minWidth: 120 }}><Typography>{photo.isCover ? 'Cover photo' : `Photo ${index + 1}`}</Typography><Typography variant="caption" color="text.secondary">Position {index + 1} of {photos.length}</Typography></Stack>
        <Button disabled={busy || index === 0} onClick={() => reorder(index, -1)} aria-label={`Move photo ${index + 1} earlier`}>Move up</Button>
        <Button disabled={busy || index === photos.length - 1} onClick={() => reorder(index, 1)} aria-label={`Move photo ${index + 1} later`}>Move down</Button>
        {!photo.isCover ? <Button disabled={busy} onClick={() => { void run(() => setCondoPhotoCover(listing.id, photo.id), 'Cover photo updated.') }}>Choose cover</Button> : null}
        <Button component="label" disabled={busy}>Replace<input hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { void replacePhoto(photo)(event) }} /></Button>
        <Button color="error" disabled={busy} onClick={() => { void run(() => removeCondoPhoto(listing.id, photo.id), 'Photo removed.') }}>Remove</Button>
      </Box>)}
    </Stack>}
  </CardContent></Card>
}
