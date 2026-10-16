import { afterEach, describe, expect, test } from 'bun:test'
import { createCondo, deleteCondo, fetchCondo, fetchCondos, fetchMarketingTemplate, updateCondo } from '../src/api/client'
import { serializeCondoQuery } from '../src/api/query'
import type { CondoListing } from '../src/api/types'

const listing: CondoListing = {
  id: '9223372036854775807',
  propertyCode: 'C-001',
  condoName: 'Sukhumvit Place',
  price: 1_000_000,
  bathrooms: 1,
  bedrooms: 1,
  size: 40,
  ownerName: 'Owner',
  contactChannels: { email: 'owner@example.test' },
  details: { furnished: true },
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
}

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
})

describe('condo API contract', () => {
  test('serializes documented filter, sort, limit, and offset parameters', () => {
    expect(serializeCondoQuery({
      search: 'Sukhumvit & Co',
      minPrice: 1_000_000,
      maxPrice: 2_500_000,
      minBedrooms: 1,
      maxBedrooms: 3,
      minBathrooms: 1,
      maxBathrooms: 2,
      minSize: 35,
      maxSize: 80,
      sortBy: 'price',
      sortOrder: 'asc',
      limit: 25,
      offset: 50,
    })).toBe('search=Sukhumvit+%26+Co&minPrice=1000000&maxPrice=2500000&minBedrooms=1&maxBedrooms=3&minBathrooms=1&maxBathrooms=2&minSize=35&maxSize=80&sortBy=price&sortOrder=asc&limit=25&offset=50')
  })

  test('preserves a bigint listing ID as a string in the detail request', async () => {
    let requestedUrl = ''
    globalThis.fetch = async (input) => {
      requestedUrl = String(input)
      return Response.json(listing)
    }

    await expect(fetchCondo(listing.id)).resolves.toEqual(listing)
    expect(new URL(requestedUrl, 'http://test.invalid').pathname).toBe(`/api/condo/${listing.id}`)
  })

  test('uses the paginated list response and preserves API errors', async () => {
    globalThis.fetch = async () => Response.json({ data: [listing], total: 21, limit: 20, offset: 20 })
    await expect(fetchCondos({ sortBy: 'id', sortOrder: 'desc', limit: 20, offset: 20 })).resolves.toEqual({
      data: [listing], total: 21, limit: 20, offset: 20,
    })

    globalThis.fetch = async () => Response.json({ message: 'Condo listing was not found' }, { status: 404 })
    await expect(fetchCondo(listing.id)).rejects.toMatchObject({ status: 404 })
  })

  test('fetches and validates a row-specific marketing template', async () => {
    let requestedUrl = ''
    globalThis.fetch = async (input) => {
      requestedUrl = String(input)
      return Response.json({ content: 'ประกาศขายคอนโด\nราคา 1 บาท' })
    }

    await expect(fetchMarketingTemplate(listing.id)).resolves.toEqual({ content: 'ประกาศขายคอนโด\nราคา 1 บาท' })
    expect(new URL(requestedUrl, 'http://test.invalid').pathname).toBe(`/api/condo/${listing.id}/marketing-template`)

    globalThis.fetch = async () => Response.json({ content: '   ' })
    await expect(fetchMarketingTemplate(listing.id)).rejects.toMatchObject({ message: 'The marketing-template response has an invalid shape.' })
  })

  test('creates a condo with a JSON POST body and parses the listing response', async () => {
    let requestInit: RequestInit | undefined
    globalThis.fetch = async (input, init) => {
      requestInit = init
      return Response.json(listing, { status: 201 })
    }

    await expect(createCondo({
      propertyCode: 'C-001', condoName: 'Sukhumvit Place', price: 1_000_000,
      size: 40, ownerName: 'Owner', bathrooms: 1, bedrooms: 1,
      contactChannels: { email: 'owner@example.test' }, details: { furnished: true },
    })).resolves.toEqual(listing)
    expect(requestInit?.method).toBe('POST')
    expect(new Headers(requestInit?.headers).get('content-type')).toContain('application/json')
    expect(JSON.parse(String(requestInit?.body))).toEqual({
      propertyCode: 'C-001', condoName: 'Sukhumvit Place', price: 1_000_000,
      size: 40, ownerName: 'Owner', bathrooms: 1, bedrooms: 1,
      contactChannels: { email: 'owner@example.test' }, details: { furnished: true },
    })
  })

  test('updates with a non-empty JSON PATCH body', async () => {
    let requestedUrl = ''
    let requestInit: RequestInit | undefined
    globalThis.fetch = async (input, init) => {
      requestedUrl = String(input)
      requestInit = init
      return Response.json({ ...listing, condoName: 'Updated Place' })
    }

    await expect(updateCondo(listing.id, { condoName: 'Updated Place', details: { floor: 12 } })).resolves.toMatchObject({ condoName: 'Updated Place' })
    expect(requestInit?.method).toBe('PATCH')
    expect(new URL(requestedUrl, 'http://test.invalid').pathname).toBe(`/api/condo/${listing.id}`)
    expect(JSON.parse(String(requestInit?.body))).toEqual({ condoName: 'Updated Place', details: { floor: 12 } })
    await expect(updateCondo(listing.id, {})).rejects.toMatchObject({ message: 'The condo update payload must not be empty.' })
  })

  test('deletes a condo with no body and accepts a 204 response', async () => {
    let requestInit: RequestInit | undefined
    globalThis.fetch = async (input, init) => {
      requestInit = init
      return new Response(null, { status: 204 })
    }

    await expect(deleteCondo(listing.id)).resolves.toBeUndefined()
    expect(requestInit?.method).toBe('DELETE')
    expect(new Headers(requestInit?.headers).has('content-type')).toBe(false)
  })

  test('exposes API error message and status for conflict responses', async () => {
    globalThis.fetch = async () => Response.json({ message: 'Property code already exists' }, { status: 409 })
    await expect(createCondo({
      propertyCode: 'C-001', condoName: 'Duplicate', price: 1, size: 1, ownerName: 'Owner',
    })).rejects.toMatchObject({ status: 409, message: 'Property code already exists' })
  })
})
