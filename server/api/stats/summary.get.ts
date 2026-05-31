// GET /api/stats/summary?period=&service=&counter= — KPI tiles with trend Δ vs previous window.
import { TICKET_STATUS } from '~/shared/constants'

interface T { createdAt: Date; calledAt: Date | null; completedAt: Date | null; status: string }

function metrics(rows: T[]) {
  const total = rows.length
  const waits = rows.filter((t) => t.calledAt).map((t) => (t.calledAt!.getTime() - t.createdAt.getTime()) / 60000)
  const handles = rows
    .filter((t) => t.completedAt && t.calledAt)
    .map((t) => (t.completedAt!.getTime() - t.calledAt!.getTime()) / 60000)
  const completed = rows.filter((t) => t.status === TICKET_STATUS.COMPLETED).length
  const absent = rows.filter((t) => t.status === TICKET_STATUS.ABSENT).length
  const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)
  return {
    total,
    avgWaitMin: Math.round(avg(waits)),
    avgHandleMin: Math.round(avg(handles) * 10) / 10,
    absenteeismPct: completed + absent ? Math.round((absent / (completed + absent)) * 1000) / 10 : 0
  }
}

// % change vs previous (null when no previous baseline)
const trend = (cur: number, prev: number) => (prev ? Math.round(((cur - prev) / prev) * 100) : null)

export default defineEventHandler(async (event) => {
  const r = parseStatsRange(event)
  const select = { createdAt: true, calledAt: true, completedAt: true, status: true }
  const cur = (await prisma.ticket.findMany({ where: ticketWhere(r, r.from, r.to), select })) as T[]
  const prev = (await prisma.ticket.findMany({ where: ticketWhere(r, r.prevFrom, r.prevTo), select })) as T[]
  const m = metrics(cur)
  const pm = metrics(prev)
  return {
    period: r.period,
    total: m.total,
    totalTrend: trend(m.total, pm.total),
    avgWaitMin: m.avgWaitMin,
    avgWaitTrend: trend(m.avgWaitMin, pm.avgWaitMin),
    avgHandleMin: m.avgHandleMin,
    avgHandleTrend: trend(m.avgHandleMin, pm.avgHandleMin),
    absenteeismPct: m.absenteeismPct,
    absenteeismTrend: trend(m.absenteeismPct, pm.absenteeismPct)
  }
})
