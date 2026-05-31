// Parse the analytics filter query (période + service + counter) into a date range
// (plus the equivalent previous window, for trend deltas). Auto-imported by Nitro.
import type { H3Event } from 'h3'

const DAY = 86_400_000

export interface StatsRange {
  from: Date
  to: Date
  prevFrom: Date
  prevTo: Date
  serviceId?: number
  counterId?: number
  period: string
}

export function parseStatsRange(event: H3Event): StatsRange {
  const q = getQuery(event)
  const now = new Date()
  let to = new Date(now)
  let from: Date
  const period = String(q.period ?? '7d')

  if (period === '30d') from = new Date(now.getTime() - 30 * DAY)
  else if (period === 'month') from = new Date(now.getFullYear(), now.getMonth(), 1)
  else if (period === 'custom' && q.from) {
    from = new Date(String(q.from))
    if (q.to) to = new Date(String(q.to))
  } else from = new Date(now.getTime() - 7 * DAY)

  const span = to.getTime() - from.getTime()
  return {
    from,
    to,
    prevFrom: new Date(from.getTime() - span),
    prevTo: new Date(from),
    serviceId: q.serviceId ? Number(q.serviceId) : undefined,
    counterId: q.counterId ? Number(q.counterId) : undefined,
    period
  }
}

export function ticketWhere(r: StatsRange, from: Date, to: Date) {
  const w: Record<string, unknown> = { createdAt: { gte: from, lt: to } }
  if (r.serviceId) w.serviceId = r.serviceId
  if (r.counterId) w.counterId = r.counterId
  return w
}
