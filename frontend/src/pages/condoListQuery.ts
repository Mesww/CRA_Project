import type { CondoColumnFilter, CondoFilterField, CondoListQuery, CondoSortBy, CondoSortOrder } from '../api/types'

export type FilterKey = 'search' | 'minPrice' | 'maxPrice' | 'minBedrooms' | 'maxBedrooms' | 'minBathrooms' | 'maxBathrooms' | 'minSize' | 'maxSize'
export type FilterDraft = Record<FilterKey, string>
export type CondoListSort = { field: CondoSortBy; direction: CondoSortOrder }

function numberOrUndefined(value: string): number | undefined {
  if (!value.trim()) return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

export function buildCondoListQuery(filters: Partial<FilterDraft>, sort: CondoListSort, page: number, pageSize: number, columnFilters: CondoColumnFilter[] = []): CondoListQuery {
  return {
    search: filters.search,
    minPrice: numberOrUndefined(filters.minPrice ?? ''), maxPrice: numberOrUndefined(filters.maxPrice ?? ''),
    minBedrooms: numberOrUndefined(filters.minBedrooms ?? ''), maxBedrooms: numberOrUndefined(filters.maxBedrooms ?? ''),
    minBathrooms: numberOrUndefined(filters.minBathrooms ?? ''), maxBathrooms: numberOrUndefined(filters.maxBathrooms ?? ''),
    minSize: numberOrUndefined(filters.minSize ?? ''), maxSize: numberOrUndefined(filters.maxSize ?? ''),
    columnFilters: columnFilters.length ? columnFilters : undefined,
    sortBy: sort.field, sortOrder: sort.direction, limit: pageSize, offset: page * pageSize,
  }
}

export const columnFilterFields: readonly CondoFilterField[] = ['id', 'propertyCode', 'condoName', 'price', 'bedrooms', 'bathrooms', 'size', 'ownerName', 'createdAt', 'status']

const textOperators = ['contains', 'equals', 'startsWith', 'endsWith'] as const
const numericOperators = ['=', '!=', '>', '>=', '<', '<='] as const
const dateOperators = ['is', 'after', 'onOrAfter', 'before', 'onOrBefore'] as const

export function operatorsForColumn(field: CondoFilterField): readonly string[] {
  if (field === 'id') return ['equals']
  if (field === 'price' || field === 'bedrooms' || field === 'bathrooms' || field === 'size') return numericOperators
  if (field === 'createdAt') return dateOperators
  if (field === 'status') return ['is']
  return textOperators
}

export function isCompleteColumnFilter(filter: CondoColumnFilter): boolean {
  const value = filter.value.trim()
  if (!value || !operatorsForColumn(filter.field).includes(filter.operator)) return false
  if (filter.field === 'createdAt') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const date = new Date(`${value}T00:00:00.000Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  }
  if (filter.field === 'id') return /^[1-9]\d*$/.test(value) &&
    (value.length < 19 || (value.length === 19 && value <= '9223372036854775807'))
  if (filter.field === 'price' || filter.field === 'bedrooms' || filter.field === 'bathrooms' || filter.field === 'size') {
    if (!/^\d+$/.test(value)) return false
    const number = Number(value)
    return Number.isSafeInteger(number) && number <= 2_147_483_647 && (filter.field === 'size' ? number >= 1 : number >= 0)
  }
  if (filter.field === 'status') return ['draft', 'published', 'archived'].includes(value)
  return true
}

const sortableFields: ReadonlySet<string> = new Set<CondoSortBy>([
  'id', 'propertyCode', 'condoName', 'price', 'bathrooms', 'bedrooms', 'size', 'ownerName', 'status', 'createdAt',
])

export function sortFromGridModel(model: readonly { field: string; sort?: CondoSortOrder | null }[]): CondoListSort {
  const first = model[0]
  if (!first?.sort || !sortableFields.has(first.field)) return { field: 'id', direction: 'desc' }
  return { field: first.field as CondoSortBy, direction: first.sort }
}
