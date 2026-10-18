import { describe, expect, test } from 'bun:test'
import type { CondoColumnFilter } from '../src/api/types'
import { serializeCondoQuery } from '../src/api/query'
import { buildCondoListQuery, isCompleteColumnFilter, operatorsForColumn } from '../src/pages/condoListQuery'

describe('condo list column filters', () => {
  test('serializes multiple column filters as one URL encoded JSON query parameter', () => {
    const filters: CondoColumnFilter[] = [
      { field: 'condoName', operator: 'contains', value: 'Park' },
      { field: 'price', operator: '>=', value: '1500000' },
    ]
    const query = buildCondoListQuery({ minPrice: '1000000' }, { field: 'price', direction: 'asc' }, 2, 25, filters)
    const params = new URLSearchParams(serializeCondoQuery(query))

    expect(JSON.parse(params.get('columnFilters') ?? 'null')).toEqual(filters)
    expect(params.get('minPrice')).toBe('1000000')
    expect(params.get('sortBy')).toBe('price')
    expect(params.get('offset')).toBe('50')
  })

  test('keeps filter operators aligned with each column type', () => {
    expect(operatorsForColumn('id')).toEqual(['equals'])
    expect(operatorsForColumn('propertyCode')).toEqual(['contains', 'equals', 'startsWith', 'endsWith'])
    expect(operatorsForColumn('size')).toEqual(['=', '!=', '>', '>=', '<', '<='])
    expect(operatorsForColumn('createdAt')).toEqual(['is', 'after', 'onOrAfter', 'before', 'onOrBefore'])
    expect(operatorsForColumn('status')).toEqual(['is'])
  })

  test('rejects incomplete or malformed values and accepts strict UTC dates and integer bounds', () => {
    expect(isCompleteColumnFilter({ field: 'condoName', operator: 'contains', value: '  ' })).toBe(false)
    expect(isCompleteColumnFilter({ field: 'createdAt', operator: 'is', value: '2024-02-30' })).toBe(false)
    expect(isCompleteColumnFilter({ field: 'createdAt', operator: 'is', value: '2024-02-29' })).toBe(true)
    expect(isCompleteColumnFilter({ field: 'createdAt', operator: 'is', value: '0001-01-01' })).toBe(true)
    expect(isCompleteColumnFilter({ field: 'id', operator: 'equals', value: '0004' })).toBe(false)
    expect(isCompleteColumnFilter({ field: 'id', operator: 'equals', value: '9223372036854775807' })).toBe(true)
    expect(isCompleteColumnFilter({ field: 'id', operator: 'equals', value: '9223372036854775808' })).toBe(false)
    expect(isCompleteColumnFilter({ field: 'bedrooms', operator: '>=', value: '-1' })).toBe(false)
    expect(isCompleteColumnFilter({ field: 'price', operator: '<=', value: '2147483647' })).toBe(true)
    expect(isCompleteColumnFilter({ field: 'price', operator: '<=', value: '2147483648' })).toBe(false)
    expect(isCompleteColumnFilter({ field: 'size', operator: '>=', value: '1' })).toBe(true)
  })
})
