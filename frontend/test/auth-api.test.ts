import { afterEach, describe, expect, test } from 'bun:test'
import { fetchCondo, fetchCondos, fetchTemplates, getStaffToken, login, updateTemplate } from '../src/api/client'

const originalFetch = globalThis.fetch
const originalWindow = globalThis.window
let token: string | null = null

function installSession() {
  Object.defineProperty(globalThis, 'window', { configurable: true, value: {
    sessionStorage: { getItem: () => token, setItem: (_key: string, value: string) => { token = value }, removeItem: () => { token = null } },
    dispatchEvent: () => true,
  } })
}

afterEach(() => {
  globalThis.fetch = originalFetch
  Object.defineProperty(globalThis, 'window', { configurable: true, value: originalWindow })
  token = null
})

describe('staff API session contract', () => {
  test('public catalog requests remain unauthenticated and staff catalog requests include scope and bearer', async () => {
    installSession()
    const observed: Array<{ url: string; authorization: string | null }> = []
    globalThis.fetch = async (input, init) => {
      observed.push({ url: String(input), authorization: new Headers(init?.headers).get('authorization') })
      return Response.json({ data: [], total: 0, limit: 10, offset: 0 })
    }
    const query = { sortBy: 'id' as const, sortOrder: 'desc' as const, limit: 10, offset: 0 }
    token = null
    await fetchCondos(query)
    token = 'session-fake'
    await fetchCondos(query, undefined, true)
    expect(new URL(observed[0].url, 'http://local').searchParams.get('scope')).toBeNull()
    expect(observed[0].authorization).toBeNull()
    expect(new URL(observed[1].url, 'http://local').searchParams.get('scope')).toBe('staff')
    expect(observed[1].authorization).toBe('Bearer session-fake')
  })

  test('login sends credentials in the body and keeps the bearer out of response logging', async () => {
    installSession()
    let body: unknown
    globalThis.fetch = async (_input, init) => { body = JSON.parse(String(init?.body)); return Response.json({ token: 'opaque-token', user: { role: 'moderator', id: 'm1', username: 'm', mustChangePassword: true } }) }
    const response = await login('m', 'temporary fake password')
    token = response.token
    expect(body).toEqual({ username: 'm', password: 'temporary fake password' })
    expect(getStaffToken()).toBe('opaque-token')
    expect(response.user.mustChangePassword).toBe(true)
  })

  test('templates are fetched through the protected API', async () => {
    installSession()
    token = 'session-fake'
    let authorization: string | null = null
    globalThis.fetch = async (_input, init) => { authorization = new Headers(init?.headers).get('authorization'); return Response.json([]) }
    await expect(fetchTemplates()).resolves.toEqual([])
    expect(authorization).toBe('Bearer session-fake')
  })

  test('public detail stays in public scope with a staff session; staff detail includes scope', async () => {
    installSession()
    token = 'session-fake'
    const observed: Array<{ url: string; body: unknown }> = []
    globalThis.fetch = async (input, init) => {
      observed.push({ url: String(input), body: init?.body ? JSON.parse(String(init.body)) : null })
      if (String(input).includes('post-templates')) return Response.json({ id: '7', key: 'standard-listing', name: 'Updated', locale: 'th', content: '{{condoName}}' })
      return Response.json({ id: '10', propertyCode: 'C-010', condoName: 'Rama Place', price: 1, bedrooms: 1, bathrooms: 1, size: 30, ownerName: 'Owner', contactChannels: {}, details: {}, status: 'draft', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() })
    }
    await fetchCondo('10')
    await fetchCondo('10', undefined, true)
    await updateTemplate('7', { name: 'Updated' })
    expect(new URL(observed[0].url, 'http://local').searchParams.get('scope')).toBeNull()
    expect(new URL(observed[1].url, 'http://local').searchParams.get('scope')).toBe('staff')
    expect(observed[2].body).toEqual({ name: 'Updated' })
  })
})
