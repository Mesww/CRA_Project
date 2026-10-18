import type { CondoListQuery } from './types'

export function serializeCondoQuery(query: CondoListQuery): string {
  const params = new URLSearchParams()
  const setText = (key: string, value: string | undefined) => {
    const trimmed = value?.trim()
    if (trimmed) params.set(key, trimmed)
  }
  const setNumber = (key: string, value: number | undefined) => {
    if (value !== undefined && Number.isFinite(value)) params.set(key, String(value))
  }

  setText('search', query.search)
  setNumber('minPrice', query.minPrice)
  setNumber('maxPrice', query.maxPrice)
  setNumber('minBedrooms', query.minBedrooms)
  setNumber('maxBedrooms', query.maxBedrooms)
  setNumber('minBathrooms', query.minBathrooms)
  setNumber('maxBathrooms', query.maxBathrooms)
  setNumber('minSize', query.minSize)
  setNumber('maxSize', query.maxSize)
  if (query.columnFilters?.length) params.set('columnFilters', JSON.stringify(query.columnFilters))
  params.set('sortBy', query.sortBy)
  params.set('sortOrder', query.sortOrder)
  params.set('limit', String(Math.min(100, Math.max(1, query.limit))))
  params.set('offset', String(Math.max(0, query.offset)))
  return params.toString()
}
