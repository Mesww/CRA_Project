import {
  ApiError,
  type CondoListQuery,
  type CondoListResponse,
  type CondoListing,
  type CreateCondoRequest,
  type MarketingTemplateResponse,
  type UpdateCondoRequest,
  type StaffUser, type PostTemplate, type ModeratorAccount,
} from './types'
import { serializeCondoQuery } from './query'
import { isValidGoogleMapsUrl } from './googleMapsUrl'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isObjectOfStrings(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every(isString)
}

function isIsoDate(value: unknown): value is string {
  return isString(value) && value.length > 0 && !Number.isNaN(Date.parse(value))
}

function isCondoListing(value: unknown): value is CondoListing {
  if (!isRecord(value)) return false
  const hasLatitude = 'latitude' in value
  const hasLongitude = 'longitude' in value
  const coordinatesAreValid = !hasLatitude && !hasLongitude ||
    hasLatitude && hasLongitude && (
      value.latitude === null && value.longitude === null ||
      isFiniteNumber(value.latitude) && value.latitude >= -90 && value.latitude <= 90 &&
      isFiniteNumber(value.longitude) && value.longitude >= -180 && value.longitude <= 180
    )
  const photosAreValid = value.photos === undefined || (
    Array.isArray(value.photos) && value.photos.every((photo) => isRecord(photo) &&
      isString(photo.id) && isString(photo.url) && isFiniteNumber(photo.position) &&
      Number.isInteger(photo.position) && photo.position >= 0 && typeof photo.isCover === 'boolean')
  )
  return (
    isString(value.id) && value.id.length > 0 &&
    isString(value.propertyCode) && isString(value.condoName) &&
    isFiniteNumber(value.price) && isFiniteNumber(value.bathrooms) &&
    isFiniteNumber(value.bedrooms) && isFiniteNumber(value.size) &&
    isString(value.ownerName) && isObjectOfStrings(value.contactChannels) &&
    isRecord(value.details) && isIsoDate(value.createdAt) && isIsoDate(value.updatedAt) && photosAreValid &&
    coordinatesAreValid &&
    (value.googleMapsUrl === undefined || value.googleMapsUrl === null || isValidGoogleMapsUrl(value.googleMapsUrl))
  )
}

function withPhotos(listing: CondoListing): CondoListing {
  return { ...listing, photos: listing.photos ?? [] }
}

function parseListResponse(value: unknown): CondoListResponse {
  if (!isRecord(value) || !Array.isArray(value.data) || !value.data.every(isCondoListing)) {
    throw new ApiError('The listings response has an invalid shape.')
  }
  if (
    !isFiniteNumber(value.total) || !Number.isInteger(value.total) || value.total < 0 ||
    !isFiniteNumber(value.limit) || !Number.isInteger(value.limit) || value.limit < 1 || value.limit > 100 ||
    !isFiniteNumber(value.offset) || !Number.isInteger(value.offset) || value.offset < 0
  ) {
    throw new ApiError('The listings pagination response has an invalid shape.')
  }
  return { data: value.data.map((listing) => withPhotos(listing)), total: value.total, limit: value.limit, offset: value.offset }
}

function parseListingResponse(value: unknown): CondoListing {
  if (!isCondoListing(value)) throw new ApiError('The listing response has an invalid shape.')
  return withPhotos(value)
}

function parseMarketingTemplateResponse(value: unknown): MarketingTemplateResponse {
  if (!isRecord(value) || !isString(value.content) || value.content.trim().length === 0) {
    throw new ApiError('The marketing-template response has an invalid shape.')
  }
  return { content: value.content }
}

interface RequestOptions {
  method?: string
  body?: unknown
  signal?: AbortSignal
}

export function getStaffToken(): string | null {
  return typeof window === 'undefined' ? null : window.sessionStorage.getItem('condo_staff_token')
}

async function request(path: string, options: RequestOptions = {}): Promise<unknown> {
  const hasBody = options.body !== undefined
  const headers = new Headers(hasBody ? { 'Content-Type': 'application/json' } : undefined)
  const token = getStaffToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers: headers.has('Authorization') || headers.has('Content-Type') ? headers : undefined,
      body: hasBody ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError('Unable to reach the condo inventory service.')
  }

  const text = await response.text()
  let body: unknown
  if (text.length > 0) {
    try {
      body = JSON.parse(text)
    } catch {
      if (response.ok) throw new ApiError('The condo inventory service returned invalid JSON.', response.status)
    }
  }
  if (!response.ok) {
    if (response.status === 401 && typeof window !== 'undefined' && getStaffToken()) {
      window.sessionStorage.removeItem('condo_staff_token')
      window.dispatchEvent(new Event('condo-auth-expired'))
    }
    const message = isRecord(body) && isString(body.message) ? body.message : `Request failed (${response.status}).`
    throw new ApiError(message, response.status)
  }
  return body
}

export async function fetchCondos(query: CondoListQuery, signal?: AbortSignal, staff = false): Promise<CondoListResponse> {
  const params = serializeCondoQuery(query)
  return parseListResponse(await request(`/condo?${params}${staff ? '&scope=staff' : ''}`, { signal }))
}

export async function login(username: string, password: string): Promise<{ token: string; user: StaffUser }> {
  return await request('/auth/login', { method: 'POST', body: { username, password } }) as { token: string; user: StaffUser }
}
export async function fetchCurrentUser(): Promise<{ user: StaffUser }> { return await request('/auth/me') as { user: StaffUser } }
export async function logout(): Promise<void> { await request('/auth/logout', { method: 'POST' }) }
export async function changePassword(currentPassword: string, newPassword: string): Promise<{ token: string; user: StaffUser }> {
  return await request('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } }) as { token: string; user: StaffUser }
}
export async function fetchTemplates(): Promise<PostTemplate[]> { return await request('/condo/post-templates') as PostTemplate[] }
export async function createTemplate(input: Omit<PostTemplate, 'id'>): Promise<PostTemplate> { return await request('/condo/post-templates', { method: 'POST', body: input }) as PostTemplate }
export async function updateTemplate(id: string, input: Partial<Pick<PostTemplate, 'name' | 'locale' | 'content'>>): Promise<PostTemplate> { return await request(`/condo/post-templates/${encodeURIComponent(id)}`, { method: 'PATCH', body: input }) as PostTemplate }
export async function deleteTemplate(id: string): Promise<void> { await request(`/condo/post-templates/${encodeURIComponent(id)}`, { method: 'DELETE' }) }
export async function generatePost(listingId: string, templateId: string): Promise<{ text: string; listing: Pick<CondoListing, 'id' | 'propertyCode' | 'condoName'>; template: Pick<PostTemplate, 'id' | 'key' | 'name' | 'locale'> }> {
  return await request('/condo/post-generations', { method: 'POST', body: { listingId, templateId } }) as { text: string; listing: Pick<CondoListing, 'id' | 'propertyCode' | 'condoName'>; template: Pick<PostTemplate, 'id' | 'key' | 'name' | 'locale'> }
}
export async function fetchModerators(): Promise<ModeratorAccount[]> { return await request('/moderators') as ModeratorAccount[] }
export async function createModerator(username: string, temporaryPassword: string): Promise<ModeratorAccount> { return await request('/moderators', { method: 'POST', body: { username, temporaryPassword } }) as ModeratorAccount }
export async function updateModerator(id: string, input: { username?: string; active?: boolean }): Promise<ModeratorAccount> { return await request(`/moderators/${encodeURIComponent(id)}`, { method: 'PATCH', body: input }) as ModeratorAccount }
export async function resetModeratorPassword(id: string, temporaryPassword: string): Promise<ModeratorAccount> { return await request(`/moderators/${encodeURIComponent(id)}/reset-password`, { method: 'POST', body: { temporaryPassword } }) as ModeratorAccount }

export async function fetchCondo(id: string, signal?: AbortSignal, staff = false): Promise<CondoListing> {
  return parseListingResponse(await request(`/condo/${encodeURIComponent(id)}${staff ? '?scope=staff' : ''}`, { signal }))
}

export async function fetchMarketingTemplate(id: string, signal?: AbortSignal): Promise<MarketingTemplateResponse> {
  return parseMarketingTemplateResponse(await request(`/condo/${encodeURIComponent(id)}/marketing-template`, { signal }))
}

export async function createCondo(payload: CreateCondoRequest, signal?: AbortSignal): Promise<CondoListing> {
  return parseListingResponse(await request('/condo', { method: 'POST', body: payload, signal }))
}

export async function updateCondo(id: string, payload: UpdateCondoRequest, signal?: AbortSignal): Promise<CondoListing> {
  if (Object.keys(payload).length === 0) throw new ApiError('The condo update payload must not be empty.')
  return parseListingResponse(await request(`/condo/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload, signal }))
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}
