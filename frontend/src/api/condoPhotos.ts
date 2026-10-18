import { getStaffToken } from './client'
import { ApiError, type CondoPhoto } from './types'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

export function resolveCondoPhotoUrl(url: string, apiBaseUrl = API_BASE_URL, frontendOrigin = window.location.origin) {
  if (!url.startsWith('/api/condo/')) throw new ApiError('Invalid photo URL.')
  const apiOrigin = new URL(apiBaseUrl, frontendOrigin).origin
  const resolved = new URL(url, apiOrigin)
  if (resolved.origin !== apiOrigin) throw new ApiError('Invalid photo URL.')
  return resolved.toString()
}

async function photoRequest(path: string, method: string, body?: BodyInit): Promise<unknown> {
  const headers = new Headers()
  if (typeof body === 'string') headers.set('Content-Type', 'application/json')
  const token = getStaffToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  let response: Response
  try { response = await fetch(`${API_BASE_URL}${path}`, { method, headers, body }) }
  catch { throw new ApiError('Unable to reach the condo inventory service.') }
  if (!response.ok) {
    if (response.status === 401 && typeof window !== 'undefined' && getStaffToken()) {
      window.sessionStorage.removeItem('condo_staff_token')
      window.dispatchEvent(new Event('condo-auth-expired'))
    }
    let message = `Request failed (${response.status}).`
    try { const value: unknown = await response.json(); if (typeof value === 'object' && value !== null && 'message' in value && typeof value.message === 'string') message = value.message } catch { /* use status message */ }
    throw new ApiError(message, response.status)
  }
  if (response.status === 204) return undefined
  return response.json()
}

export async function uploadCondoPhoto(listingId: string, file: File): Promise<CondoPhoto> {
  const data = new FormData(); data.append('photo', file)
  return await photoRequest(`/condo/${encodeURIComponent(listingId)}/photos`, 'POST', data) as CondoPhoto
}
export async function replaceCondoPhoto(listingId: string, photoId: string, file: File): Promise<CondoPhoto> {
  const data = new FormData(); data.append('photo', file)
  return await photoRequest(`/condo/${encodeURIComponent(listingId)}/photos/${encodeURIComponent(photoId)}`, 'PUT', data) as CondoPhoto
}
export async function reorderCondoPhotos(listingId: string, photoIds: string[]): Promise<void> {
  await photoRequest(`/condo/${encodeURIComponent(listingId)}/photos/order`, 'PATCH', JSON.stringify({ photoIds }))
}
export async function setCondoPhotoCover(listingId: string, photoId: string): Promise<void> {
  await photoRequest(`/condo/${encodeURIComponent(listingId)}/photos/${encodeURIComponent(photoId)}/cover`, 'PATCH')
}
export async function removeCondoPhoto(listingId: string, photoId: string): Promise<void> {
  await photoRequest(`/condo/${encodeURIComponent(listingId)}/photos/${encodeURIComponent(photoId)}`, 'DELETE')
}

export async function fetchCondoPhotoBlob(url: string): Promise<Blob> {
  const headers = new Headers()
  const token = getStaffToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  let response: Response
  try { response = await fetch(resolveCondoPhotoUrl(url), { headers, cache: 'no-store' }) }
  catch { throw new ApiError('Unable to load this photo.') }
  if (!response.ok) throw new ApiError(response.status === 404 ? 'This photo is unavailable.' : `Unable to load this photo (${response.status}).`, response.status)
  return response.blob()
}
