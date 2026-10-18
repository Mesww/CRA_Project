import { afterAll, afterEach, describe, expect, test } from 'bun:test'
import { fetchCondo, fetchCondos } from '../src/api/client'
import { uploadCondoPhoto, fetchCondoPhotoBlob, reorderCondoPhotos, resolveCondoPhotoUrl } from '../src/api/condoPhotos'

const originalFetch = globalThis.fetch
const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window')
const tokens = new Map<string, string>()
Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: { origin: 'http://test.invalid' }, sessionStorage: { getItem: (key: string) => tokens.get(key) ?? null, setItem: (key: string, value: string) => tokens.set(key, value), removeItem: (key: string) => tokens.delete(key) } } })
afterEach(() => { globalThis.fetch = originalFetch; tokens.clear() })
afterAll(() => { if (originalWindowDescriptor) Object.defineProperty(globalThis, 'window', originalWindowDescriptor); else Reflect.deleteProperty(globalThis, 'window') })

describe('condo photo API', () => {
  test('resolves photo URLs against a configured cross-origin API', () => {
    expect(resolveCondoPhotoUrl('/api/condo/1/photos/p1/file', 'https://inventory.example/api', 'https://frontend.example'))
      .toBe('https://inventory.example/api/condo/1/photos/p1/file')
  })

  test('accepts old listing responses as empty photos and validates supplied photo metadata', async () => {
    const oldListing = { id: '1', propertyCode: 'A', condoName: 'Home', price: 1, bathrooms: 1, bedrooms: 1, size: 1, ownerName: 'Owner', contactChannels: {}, details: {}, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' }
    globalThis.fetch = async () => Response.json(oldListing)
    await expect(fetchCondo('1')).resolves.toMatchObject({ photos: [] })
    globalThis.fetch = async () => Response.json({ data: [{ ...oldListing, photos: [{ id: 'p1', url: '/api/condo/1/photos/p1/file', position: 0, isCover: true }] }], total: 1, limit: 25, offset: 0 })
    await expect(fetchCondos({ sortBy: 'id', sortOrder: 'desc', limit: 25, offset: 0 })).resolves.toMatchObject({ data: [{ photos: [{ id: 'p1', position: 0, isCover: true }] }] })
    globalThis.fetch = async () => Response.json({ ...oldListing, photos: [{ id: 'p1', url: 'x', position: -1, isCover: true }] })
    await expect(fetchCondo('1')).rejects.toMatchObject({ message: 'The listing response has an invalid shape.' })
  })

  test('accepts optional location fields and rejects invalid coordinate pairs or map URLs', async () => {
    const oldListing = { id: '1', propertyCode: 'A', condoName: 'Home', price: 1, bathrooms: 1, bedrooms: 1, size: 1, ownerName: 'Owner', contactChannels: {}, details: {}, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' }
    globalThis.fetch = async () => Response.json({ ...oldListing, latitude: 13.7, longitude: 100.5, googleMapsUrl: 'https://maps.app.goo.gl/example' })
    await expect(fetchCondo('1')).resolves.toMatchObject({ latitude: 13.7, longitude: 100.5, googleMapsUrl: 'https://maps.app.goo.gl/example' })
    globalThis.fetch = async () => Response.json({ ...oldListing, googleMapsUrl: 'https://www.google.co.th/maps/place/Example' })
    await expect(fetchCondo('1')).resolves.toMatchObject({ googleMapsUrl: 'https://www.google.co.th/maps/place/Example' })
    globalThis.fetch = async () => Response.json({ ...oldListing, googleMapsUrl: 'https://goo.gl/maps/example' })
    await expect(fetchCondo('1')).resolves.toMatchObject({ googleMapsUrl: 'https://goo.gl/maps/example' })
    globalThis.fetch = async () => Response.json({ ...oldListing, latitude: 13.7 })
    await expect(fetchCondo('1')).rejects.toMatchObject({ message: 'The listing response has an invalid shape.' })
    globalThis.fetch = async () => Response.json({ ...oldListing, latitude: null })
    await expect(fetchCondo('1')).rejects.toMatchObject({ message: 'The listing response has an invalid shape.' })
    globalThis.fetch = async () => Response.json({ ...oldListing, longitude: null })
    await expect(fetchCondo('1')).rejects.toMatchObject({ message: 'The listing response has an invalid shape.' })
    globalThis.fetch = async () => Response.json({ ...oldListing, latitude: 91, longitude: 100.5 })
    await expect(fetchCondo('1')).rejects.toMatchObject({ message: 'The listing response has an invalid shape.' })
    globalThis.fetch = async () => Response.json({ ...oldListing, googleMapsUrl: 'https://example.com/maps' })
    await expect(fetchCondo('1')).rejects.toMatchObject({ message: 'The listing response has an invalid shape.' })
    globalThis.fetch = async () => Response.json({ ...oldListing, googleMapsUrl: 'https://person@google.com/maps' })
    await expect(fetchCondo('1')).rejects.toMatchObject({ message: 'The listing response has an invalid shape.' })
  })

  test('uploads multipart photo data and sends ordering as JSON', async () => {
    const requests: Array<{ url: string; init?: RequestInit }> = []
    globalThis.fetch = async (input, init) => { requests.push({ url: String(input), init }); return Response.json({ id: 'p1', url: '/api/condo/1/photos/p1/file', position: 0, isCover: true }) }
    await uploadCondoPhoto('1', new File(['jpeg'], 'anything.jpg', { type: 'image/jpeg' }))
    await reorderCondoPhotos('1', ['p1'])
    expect(requests[0]?.url).toEndWith('/condo/1/photos')
    expect(requests[0]?.init?.method).toBe('POST')
    expect(requests[0]?.init?.body).toBeInstanceOf(FormData)
    expect(new Headers(requests[0]?.init?.headers).has('content-type')).toBe(false)
    expect(requests[1]?.init?.body).toBe(JSON.stringify({ photoIds: ['p1'] }))
  })

  test('uses bearer header for private photo preview without adding credentials to the URL', async () => {
    tokens.set('condo_staff_token', 'secret-token')
    let requested: Request | string | URL = ''
    globalThis.fetch = async (input, init) => { requested = input; expect(new Headers(init?.headers).get('authorization')).toBe('Bearer secret-token'); return new Response(new Blob(['image'])) }
    await fetchCondoPhotoBlob('/api/condo/1/photos/p1/file')
    expect(String(requested)).not.toContain('secret-token')
  })
})
