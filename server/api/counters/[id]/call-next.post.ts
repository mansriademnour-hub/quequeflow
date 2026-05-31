// POST /api/counters/:id/call-next — pull the next waiting ticket for this
// counter's service into "called", mark the counter busy, and announce it.
import { TICKET_STATUS, COUNTER_STATUS } from '~/shared/constants'

export default defineEventHandler(async (event) => {
  const counterId = Number(getRouterParam(event, 'id'))
  await assertCounterAccess(event, counterId) // agent → own counter only; supervisor/admin → any

  const counter = await prisma.counter.findUnique({ where: { id: counterId } })
  if (!counter) throw createError({ statusCode: 404, statusMessage: 'Guichet introuvable' })

  // One active ticket per counter — must finish the current one first.
  const active = await prisma.ticket.findFirst({
    where: { counterId, status: { in: [TICKET_STATUS.CALLED, TICKET_STATUS.IN_PROGRESS] } }
  })
  if (active) {
    throw createError({ statusCode: 409, statusMessage: "Terminez le ticket en cours avant d'appeler le suivant." })
  }

  // Next waiting ticket (for the counter's service, or any if unassigned).
  const where: { status: string; serviceId?: number } = { status: TICKET_STATUS.WAITING }
  if (counter.serviceId) where.serviceId = counter.serviceId
  const next = await prisma.ticket.findFirst({
    where,
    orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }]
  })
  if (!next) throw createError({ statusCode: 409, statusMessage: 'Aucun ticket en attente.' })

  const now = new Date()
  const ticket = await prisma.ticket.update({
    where: { id: next.id },
    data: {
      status: TICKET_STATUS.CALLED,
      calledAt: now,
      startedAt: now,
      counterId,
      agentId: counter.agentId ?? undefined
    },
    include: { service: true }
  })
  const updatedCounter = await prisma.counter.update({
    where: { id: counterId },
    data: { status: COUNTER_STATUS.BUSY },
    include: { service: true, agent: { select: { id: true, name: true } } }
  })

  broadcast('ticket:called', { ticket, counter: updatedCounter })
  broadcast('counter:status', { counter: updatedCounter })

  return { ticket, counter: updatedCounter }
})
