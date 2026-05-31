// GET /api/counters — all counters with their service + assigned agent, plus
// today's average handling time per counter (for the supervision grid tiles).
import { TICKET_STATUS } from '~/shared/constants'

export default defineEventHandler(async () => {
  const counters = await prisma.counter.findMany({
    orderBy: { label: 'asc' },
    include: {
      service: true,
      agent: { select: { id: true, name: true, avatarUrl: true, role: true } }
    }
  })

  // Average handling time per counter from today's completed tickets.
  const startOfDay = new Date()
  startOfDay.setHours(0, 0, 0, 0)
  const completed = await prisma.ticket.findMany({
    where: {
      status: TICKET_STATUS.COMPLETED,
      completedAt: { gte: startOfDay },
      counterId: { not: null },
      calledAt: { not: null }
    },
    select: { counterId: true, calledAt: true, completedAt: true }
  })
  const byCounter = new Map<number, number[]>()
  for (const t of completed) {
    const sec = (t.completedAt!.getTime() - t.calledAt!.getTime()) / 1000
    const arr = byCounter.get(t.counterId!) ?? []
    arr.push(sec)
    byCounter.set(t.counterId!, arr)
  }

  return counters.map((c) => {
    const durs = byCounter.get(c.id) ?? []
    const avgHandlingSec = durs.length ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) : 0
    return { ...c, avgHandlingSec }
  })
})
