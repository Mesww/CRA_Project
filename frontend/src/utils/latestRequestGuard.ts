export interface LatestRequestGuard {
  start(): number
  isLatest(requestId: number): boolean
}

export function createLatestRequestGuard(): LatestRequestGuard {
  let latestRequestId = 0

  return {
    start: () => ++latestRequestId,
    isLatest: (requestId) => requestId === latestRequestId,
  }
}
