import { describe, expect, test } from 'bun:test'
import { openStreetMapEmbedUrl } from '../src/pages/openStreetMapEmbedUrl'

describe('OpenStreetMap embed', () => {
  test('keeps the marker and bounding box in range at coordinate boundaries', () => {
    const northEast = new URL(openStreetMapEmbedUrl(90, 180))
    expect(northEast.searchParams.get('bbox')).toBe('179.99,89.99,180,90')
    expect(northEast.searchParams.get('marker')).toBe('90,180')

    const southWest = new URL(openStreetMapEmbedUrl(-90, -180))
    expect(southWest.searchParams.get('bbox')).toBe('-180,-90,-179.99,-89.99')
    expect(southWest.searchParams.get('marker')).toBe('-90,-180')
  })
})
