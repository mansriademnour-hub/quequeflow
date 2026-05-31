// GET /api/stats/agent-sessions?page=&pageSize= — paginated agent session table.
import { TICKET_STATUS } from '~/shared/constants'

export default defineEventHandler(async (event) => {
  const q = getQuery(event)
  const page = Math.max(1, Number(q.page) || 1)
  const pageSize = Math.min(50, Number(q.pageSize) || 10)

  const total = await prisma.agentSession.count()
  const sessions = await prisma.agentSession.findMany({
    orderBy: { startedAt: 'desc' },
    skip: (page - 1) * pageSize,
    take: pageSize,
    include: { user: { select: { id: true, name: true } } }
  })

  // counter labels (AgentSession.counterId has no relation) + tickets served per agent
  const counters = await prisma.counter.findMany({ select: { id: true, label: true } })
  const counterLabel = new Map(counters.map((c) => [c.id, c.label]))
  const served = await prisma.ticket.groupBy({
    by: ['agentId'],
    where: { status: TICKET_STATUS.COMPLETED },
    _count: { _all: true }
  })
  const servedBy = new Map(served.map((g) => [g.agentId, g._count._all]))

  const rows = sessions.map((s) => ({
    id: s.id,
    agent: s.user?.name ?? '—',
    counter: s.counterId ? (counterLabel.get(s.counterId) ?? null) : null,
    startedAt: s.startedAt,
    endedAt: s.endedAt,
    status: s.status,
    durationMin: Math.round(((s.endedAt?.getTime() ?? Date.now()) - s.startedAt.getTime()) / 60000),
    ticketsServed: servedBy.get(s.userId) ?? 0
  }))

  return { rows, total, page, pageSize }
})
