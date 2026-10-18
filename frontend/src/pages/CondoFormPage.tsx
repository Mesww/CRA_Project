import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  Alert, Box, Button, Card, CardContent, Checkbox, Container, FormControlLabel, Grid, Stack, TextField, Typography,
  FormControl, InputLabel, MenuItem, Select,
} from '@mui/material'
import { createCondo, fetchCondo, isAbortError, updateCondo } from '../api/client'
import type { CondoCreateInput, CondoListing, CondoUpdateInput } from '../api/types'
import { ApiError } from '../api/types'
import { AppShell } from '../components/AppShell'
import { ErrorState, LoadingState } from '../components/NoticeState'
import { useAuth } from '../auth/AuthContext'
import { CondoPhotoManager } from '../components/CondoPhotoManager'
import { isValidGoogleMapsUrl } from '../api/googleMapsUrl'

type Draft = {
  propertyCode: string; condoName: string; ownerName: string; price: string; bathrooms: string; bedrooms: string; size: string
  phone: string; line: string; email: string; facebook: string; floor: string; furnished: boolean; amenities: string; view: string
  latitude: string; longitude: string; googleMapsUrl: string
}

const emptyDraft: Draft = { propertyCode: '', condoName: '', ownerName: '', price: '', bathrooms: '1', bedrooms: '1', size: '', phone: '', line: '', email: '', facebook: '', floor: '', furnished: false, amenities: '', view: '', latitude: '', longitude: '', googleMapsUrl: '' }
const contactKeys = ['phone', 'line', 'email', 'facebook'] as const

function draftFromListing(listing: CondoListing): Draft {
  const details = listing.details
  return {
    propertyCode: listing.propertyCode, condoName: listing.condoName, ownerName: listing.ownerName,
    price: String(listing.price), bathrooms: String(listing.bathrooms), bedrooms: String(listing.bedrooms), size: String(listing.size),
    phone: listing.contactChannels.phone ?? '', line: listing.contactChannels.line ?? '', email: listing.contactChannels.email ?? '', facebook: listing.contactChannels.facebook ?? '',
    floor: details.floor === undefined ? '' : String(details.floor), furnished: details.furnished === true,
    amenities: details.amenities?.join(', ') ?? '', view: details.view ?? '',
    latitude: listing.latitude == null ? '' : String(listing.latitude), longitude: listing.longitude == null ? '' : String(listing.longitude), googleMapsUrl: listing.googleMapsUrl ?? '',
  }
}

function integer(value: string) { return /^\d+$/.test(value.trim()) ? Number(value) : undefined }
export function CondoFormPage() {
  const { id } = useParams<{ id: string }>()
  const editing = Boolean(id)
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const [status, setStatus] = useState<'draft' | 'published' | 'archived'>('draft')
  const [savedListing, setSavedListing] = useState<CondoListing | null>(null)
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [loading, setLoading] = useState(editing)
  const [loadError, setLoadError] = useState<ApiError | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const successMessage = typeof (location.state as { successMessage?: unknown } | null)?.successMessage === 'string'
    ? (location.state as { successMessage: string }).successMessage : null

  useEffect(() => {
    const controller = new AbortController()
    void Promise.resolve().then(async () => {
      setLoadError(null)
      setSubmitError(null)
      setValidationError(null)
      setDraft(emptyDraft)
      if (!id) {
        setLoading(false)
        return
      }
      setLoading(true)
      try {
        const listing = await fetchCondo(id, controller.signal, true)
        if (!controller.signal.aborted) { setDraft(draftFromListing(listing)); setStatus(listing.status ?? 'published'); setSavedListing(listing) }
      } catch (caught) {
        if (!isAbortError(caught) && !controller.signal.aborted) {
          setLoadError(caught instanceof ApiError ? caught : new ApiError('Unable to load this listing.'))
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    })
    return () => controller.abort()
  }, [id])

  const update = (key: keyof Draft, value: string | boolean) => setDraft((current) => ({ ...current, [key]: value }))
  const errors = useMemo(() => {
    if (!draft.propertyCode.trim() || !draft.condoName.trim() || !draft.ownerName.trim()) return 'Property code, condo name, and owner name are required.'
    if (integer(draft.price) === undefined || integer(draft.bathrooms) === undefined || integer(draft.bedrooms) === undefined) return 'Price, bathrooms, and bedrooms must be whole numbers of 0 or more.'
    if (integer(draft.size) === undefined || Number(draft.size) < 1) return 'Size must be a whole number of at least 1.'
    if (draft.floor.trim() && !Number.isFinite(Number(draft.floor))) return 'Floor must be a number.'
    const hasLatitude = draft.latitude.trim() !== '', hasLongitude = draft.longitude.trim() !== ''
    if (hasLatitude !== hasLongitude) return 'Enter both latitude and longitude.'
    if (hasLatitude && (!Number.isFinite(Number(draft.latitude)) || Number(draft.latitude) < -90 || Number(draft.latitude) > 90)) return 'Latitude must be between -90 and 90.'
    if (hasLongitude && (!Number.isFinite(Number(draft.longitude)) || Number(draft.longitude) < -180 || Number(draft.longitude) > 180)) return 'Longitude must be between -180 and 180.'
    if (draft.googleMapsUrl.trim() && !isValidGoogleMapsUrl(draft.googleMapsUrl.trim())) return 'Enter a valid HTTPS Google Maps sharing URL.'
    return null
  }, [draft])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setValidationError(null); setSubmitError(null)
    if (errors) { setValidationError(errors); return }
    const contacts = Object.fromEntries(contactKeys.filter((key) => draft[key].trim()).map((key) => [key, draft[key].trim()]))
    const details: Record<string, unknown> = {}
    if (draft.floor.trim()) details.floor = Number(draft.floor)
    if (draft.furnished) details.furnished = true
    const amenities = draft.amenities.split(',').map((item) => item.trim()).filter(Boolean)
    if (amenities.length) details.amenities = amenities
    if (draft.view.trim()) details.view = draft.view.trim()
    const locationFields = { latitude: draft.latitude.trim() ? Number(draft.latitude) : null, longitude: draft.longitude.trim() ? Number(draft.longitude) : null, googleMapsUrl: draft.googleMapsUrl.trim() || null }
    const payload = { propertyCode: draft.propertyCode.trim(), condoName: draft.condoName.trim(), ownerName: draft.ownerName.trim(), price: integer(draft.price)!, bathrooms: integer(draft.bathrooms)!, bedrooms: integer(draft.bedrooms)!, size: integer(draft.size)!, ...(editing ? { contactChannels: contacts, details, status, ...locationFields } : { ...(Object.keys(contacts).length ? { contactChannels: contacts } : {}), ...(Object.keys(details).length ? { details } : {}), ...(locationFields.latitude !== null ? { latitude: locationFields.latitude, longitude: locationFields.longitude } : {}), ...(locationFields.googleMapsUrl ? { googleMapsUrl: locationFields.googleMapsUrl } : {}) }) }
    setSubmitting(true)
    try {
      const saved = editing ? await updateCondo(id!, payload as CondoUpdateInput) : await createCondo(payload as CondoCreateInput)
      setSavedListing(saved)
      const message = editing ? 'Condo listing updated successfully.' : 'Condo listing created successfully.'
      if (editing) navigate(`/staff/condos/${encodeURIComponent(saved.id)}`, { state: { successMessage: message } })
      else navigate(`/condos/${encodeURIComponent(saved.id)}/edit`, { replace: true, state: { successMessage: 'Listing saved. You can now add photos.' } })
    } catch (caught) { setSubmitError(caught instanceof ApiError ? caught.message : 'Unable to save this listing.') } finally { setSubmitting(false) }
  }

  if (loading) return <AppShell><Container maxWidth="lg" sx={{ py: 5 }}><LoadingState label="Loading listing…" /></Container></AppShell>
  if (loadError) return <AppShell><Container maxWidth="lg" sx={{ py: 5 }}>{loadError.status === 404 ? <Stack spacing={2}><Typography variant="h4">Listing not found</Typography><Typography color="text.secondary">This condo may have been removed.</Typography><Button onClick={() => navigate('/staff/inventory')}>Back to inventory</Button></Stack> : <ErrorState message={loadError.message} onRetry={() => navigate(0)} />}</Container></AppShell>

  return <AppShell><Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
    <Button onClick={() => navigate(editing ? `/staff/condos/${id}` : '/staff/inventory')} sx={{ mb: 2 }}>← {editing ? 'Cancel' : 'Back to inventory'}</Button>
    <Stack spacing={0.75} sx={{ mb: 3 }}><Typography variant="overline" color="primary.main" sx={{ fontWeight: 700, letterSpacing: '0.12em' }}>{editing ? 'EDIT LISTING' : 'NEW LISTING'}</Typography><Typography variant="h3" component="h1" sx={{ fontSize: { xs: '2rem', sm: '3rem' }, letterSpacing: '-0.04em' }}>{editing ? 'Edit condo listing' : 'Add a condo listing'}</Typography><Typography color="text.secondary">Keep the listing information clear and up to date.</Typography></Stack>
    <Box component="form" onSubmit={submit}><Stack spacing={2.5}>
      {successMessage ? <Alert severity="success" onClose={() => navigate(location.pathname, { replace: true, state: null })}>{successMessage}</Alert> : null}
      {validationError || submitError ? <Alert severity="error">{validationError ?? submitError}</Alert> : null}
      <Card><CardContent sx={{ p: { xs: 2, sm: 3 } }}><Typography variant="h6" gutterBottom>Core listing information</Typography><Grid container spacing={2}>
        {([['propertyCode', 'Property code'], ['condoName', 'Condo name'], ['ownerName', 'Owner name']] as const).map(([key, label]) => <Grid key={key} size={{ xs: 12, sm: 4 }}><TextField label={label} value={draft[key]} onChange={(e) => update(key, e.target.value)} fullWidth required /></Grid>)}
        {([['price', 'Price'], ['bathrooms', 'Bathrooms'], ['bedrooms', 'Bedrooms'], ['size', 'Size (m²)']] as const).map(([key, label]) => <Grid key={key} size={{ xs: 6, sm: 3 }}><TextField label={label} type="number" value={draft[key]} onChange={(e) => update(key, e.target.value)} fullWidth required slotProps={{ htmlInput: { min: key === 'size' ? 1 : 0, step: 1 } }} /></Grid>)}
      </Grid></CardContent></Card>
      <Card><CardContent sx={{ p: { xs: 2, sm: 3 } }}><Typography variant="h6" gutterBottom>Contact channels</Typography><Grid container spacing={2}>{contactKeys.map((key) => <Grid key={key} size={{ xs: 12, sm: 6 }}><TextField label={key[0].toUpperCase() + key.slice(1)} value={draft[key]} onChange={(e) => update(key, e.target.value)} fullWidth /></Grid>)}</Grid></CardContent></Card>
      <Card><CardContent sx={{ p: { xs: 2, sm: 3 } }}><Typography variant="h6" gutterBottom>Additional details</Typography><Grid container spacing={2}><Grid size={{ xs: 12, sm: 4 }}><TextField label="Floor" type="number" value={draft.floor} onChange={(e) => update('floor', e.target.value)} fullWidth slotProps={{ htmlInput: { step: 'any' } }} /></Grid><Grid size={{ xs: 12, sm: 8 }}><TextField label="View" value={draft.view} onChange={(e) => update('view', e.target.value)} fullWidth /></Grid><Grid size={12}><TextField label="Amenities" helperText="Separate amenities with commas" value={draft.amenities} onChange={(e) => update('amenities', e.target.value)} fullWidth /></Grid><Grid size={12}><FormControlLabel control={<Checkbox checked={draft.furnished} onChange={(e) => update('furnished', e.target.checked)} />} label="Furnished" /></Grid></Grid></CardContent></Card>
      <Card><CardContent sx={{ p: { xs: 2, sm: 3 } }}><Typography variant="h6" gutterBottom>Location</Typography><Grid container spacing={2}><Grid size={{ xs: 12, sm: 6 }}><TextField label="Latitude" type="number" value={draft.latitude} onChange={(e) => update('latitude', e.target.value)} fullWidth slotProps={{ htmlInput: { min: -90, max: 90, step: 'any' } }} /></Grid><Grid size={{ xs: 12, sm: 6 }}><TextField label="Longitude" type="number" value={draft.longitude} onChange={(e) => update('longitude', e.target.value)} fullWidth slotProps={{ htmlInput: { min: -180, max: 180, step: 'any' } }} /></Grid><Grid size={12}><TextField label="Google Maps sharing URL" type="url" value={draft.googleMapsUrl} onChange={(e) => update('googleMapsUrl', e.target.value)} fullWidth helperText="Paste the Google Maps listing or sharing link." /></Grid></Grid></CardContent></Card>
      {editing && user ? <FormControl fullWidth><InputLabel id="listing-status-label">Listing status</InputLabel><Select labelId="listing-status-label" label="Listing status" value={status} onChange={e => setStatus(e.target.value as typeof status)}><MenuItem value="draft">Draft</MenuItem><MenuItem value="published">Published</MenuItem><MenuItem value="archived">Archived</MenuItem></Select></FormControl> : null}
      {editing && user && savedListing ? <CondoPhotoManager listing={savedListing} onListingChange={setSavedListing} /> : null}
      <Stack direction="row" spacing={1.5} sx={{ justifyContent: 'flex-end' }}><Button type="button" onClick={() => navigate(editing ? `/staff/condos/${id}` : '/staff/inventory')} disabled={submitting}>Cancel</Button><Button type="submit" variant="contained" disabled={submitting}>{submitting ? 'Saving…' : editing ? 'Save changes' : 'Create listing'}</Button></Stack>
    </Stack></Box>
  </Container></AppShell>
}
