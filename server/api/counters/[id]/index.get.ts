// GET /api/counters/:id — full agent-station state: counter, current ticket,
// today's KPIs, and recent call history.
import { TICKET_STATUS } from '~/shared/constants'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  await assertCounterAccess(event, id) // agents can't read another agent's station/dashboard

  const counter = await prisma.counter.findUnique({
    where: { id },
    include: {
      service: true,
      agent: { select: { id: true, name: true, avatarUrl: true, role: true } }
    }
  })
  if (!counter) throw createError({ statusCode: 404, statusMessage: 'Guichet introuvable' })

  // Currently-serving ticket at this counter (called or in progress).
  const current = await prisma.ticket.findFirst({
    where: { counterId: id, status: { in: [TICKET_STATUS.CALLED, TICKET_STATUS.IN_PROGRESS] } },
    orderBy: { calledAt: 'desc' },
    include: { service: true }
  })

  // Today's KPIs.
  const startOfDay = new Date()
  startOfDay.setHours(0, 0, 0, 0)
  const completedToday = await prisma.ticket.findMany({
    where: { counterId: id, status: TICKET_STATUS.COMPLETED, completedAt: { gte: startOfDay } },
    select: { calledAt: true, completedAt: true }
  })
  const processedToday = completedToday.length
  const durations = completedToday
    .filter((t) => t.calledAt && t.completedAt)
    .map((t) => (t.completedAt!.getTime() - t.calledAt!.getTime()) / 1000)
  const avgHandlingSec = durations.length
    ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length)
    : 0

  // Recent call history.
  const history = await prisma.ticket.findMany({
    where: {
      counterId: id,
      status: { in: [TICKET_STATUS.COMPLETED, TICKET_STATUS.ABSENT] },
      calledAt: { not: null }
    },
    orderBy: { calledAt: 'desc' },
    take: 5,
    include: { service: true }
  })

  return { counter, current, kpis: { processedToday, avgHandlingSec }, history }
})
