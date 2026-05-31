// GET /api/stats/live — top-line KPIs for the supervisor cockpit, plus
// today-vs-yesterday trend deltas (null when there is no yesterday baseline).
import { TICKET_STATUS, COUNTER_STATUS } from '~/shared/constants'

const pct = (cur: number, prev: number) => (prev ? Math.round(((cur - prev) / prev) * 100) : null)

// Per-day aggregates used for the trend comparison.
async function dayMetrics(start: Date, end: Date) {
  const created = await prisma.ticket.count({ where: { createdAt: { gte: start, lt: end } } })

  const ratings = await prisma.rating.findMany({
    where: { createdAt: { gte: start, lt: end } },
    select: { score: true }
  })
  let satisfaction: number
  let satisfactionSource: 'ratings' | 'proxy'
  if (ratings.length) {
    satisfaction = Math.round((ratings.reduce((a, r) => a + r.score, 0) / ratings.length / 5) * 100)
    satisfactionSource = 'ratings'
  } else {
    const completed = await prisma.ticket.count({
      where: { status: TICKET_STATUS.COMPLETED, completedAt: { gte: start, lt: end } }
    })
    const absent = await prisma.ticket.count({
      where: { status: TICKET_STATUS.ABSENT, calledAt: { gte: start, lt: end } }
    })
    const handled = completed + absent
    satisfaction = handled ? Math.round((completed / handled) * 100) : 100
    satisfactionSource = 'proxy'
  }
  return { created, satisfaction, satisfactionSource, ratingCount: ratings.length }
}

export default defineEventHandler(async () => {
  // Instantaneous waiting metrics.
  const waitingTickets = await prisma.ticket.findMany({
    where: { status: TICKET_STATUS.WAITING },
    select: { createdAt: true }
  })
  const waiting = waitingTickets.length
  const waitsMin = waitingTickets.map((t) => (Date.now() - new Date(t.createdAt).getTime()) / 60000)
  const maxWaitMin = waitsMin.length ? Math.round(Math.max(...waitsMin)) : 0
  const avgWaitMin = waitsMin.length ? Math.round(waitsMin.reduce((a, b) => a + b, 0) / waitsMin.length) : 0

  const countersTotal = await prisma.counter.count()
  const countersActive = await prisma.counter.count({
    where: { status: { in: [COUNTER_STATUS.OPEN, COUNTER_STATUS.BUSY] } }
  })

  // Today vs yesterday windows.
  const startToday = new Date()
  startToday.setHours(0, 0, 0, 0)
  const startTomorrow = new Date(startToday)
  startTomorrow.setDate(startTomorrow.getDate() + 1)
  const startYesterday = new Date(startToday)
  startYesterday.setDate(startYesterday.getDate() - 1)

  const today = await dayMetrics(startToday, startTomorrow)
  const yesterday = await dayMetrics(startYesterday, startToday)

  return {
    waiting,
    maxWaitMin,
    avgWaitMin,
    countersActive,
    countersTotal,
    satisfaction: today.satisfaction,
    satisfactionSource: today.satisfactionSource,
    ratingCount: today.ratingCount,
    ticketsToday: today.created,
    // Trends vs yesterday (null when no baseline yet).
    ticketsTrend: pct(today.created, yesterday.created),
    satisfactionTrend: pct(today.satisfaction, yesterday.satisfaction)
  }
})
