import { describe, expect, test } from 'bun:test'
import { buildCondoListQuery, sortFromGridModel } from '../src/pages/condoListQuery'
import { serializeCondoQuery } from '../src/api/query'

describe('condo list sorting', () => {
  test('turns a column sort into a server query before applying pagination', () => {
    const sort = sortFromGridModel([{ field: 'price', sort: 'asc' }])
    const query = buildCondoListQuery({ search: '' }, sort, 0, 25)
    const params = new URLSearchParams(serializeCondoQuery(query))

    expect(params.get('sortBy')).toBe('price')
    expect(params.get('sortOrder')).toBe('asc')
    expect(params.get('offset')).toBe('0')
    expect(params.get('limit')).toBe('25')
  })

  test('supports the other sortable headers and restores newest order when cleared', () => {
    expect(sortFromGridModel([{ field: 'id', sort: 'asc' }])).toEqual({ field: 'id', direction: 'asc' })
    expect(sortFromGridModel([{ field: 'id', sort: 'desc' }])).toEqual({ field: 'id', direction: 'desc' })
    for (const field of ['propertyCode', 'condoName', 'bedrooms', 'bathrooms', 'size', 'ownerName', 'status', 'createdAt']) {
      expect(sortFromGridModel([{ field, sort: 'desc' }])).toEqual({ field, direction: 'desc' })
    }
    expect(sortFromGridModel([])).toEqual({ field: 'id', direction: 'desc' })
  })
})
