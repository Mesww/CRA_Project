import { describe, expect, test } from 'bun:test'
import { createLatestRequestGuard } from '../src/utils/latestRequestGuard'

describe('latest request guard', () => {
  test('accepts only the most recently started request', () => {
    const guard = createLatestRequestGuard()
    const first = guard.start()
    const second = guard.start()

    expect(guard.isLatest(first)).toBe(false)
    expect(guard.isLatest(second)).toBe(true)
  })

  test('keeps a newer result free from stale success or failure effects', () => {
    const guard = createLatestRequestGuard()
    const first = guard.start()
    const second = guard.start()
    let content: string | undefined
    let error: string | undefined

    const applyResult = (requestId: number, result: string | Error) => {
      if (!guard.isLatest(requestId)) return
      if (result instanceof Error) error = result.message
      else content = result
    }

    applyResult(second, 'Newer listing')
    applyResult(first, new Error('Older request failed'))

    expect(content).toBe('Newer listing')
    expect(error).toBeUndefined()
  })
})
