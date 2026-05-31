// POST /api/tickets/:id/transfer — move the ticket currently being served to
// another service. It is re-queued at the back of the target service with a new
// number, and the agent's counter is freed.
//   body: { serviceId: number, priority?: boolean }
import { TICKET_STATUS, COUNTER_STATUS } from '~/shared/constants'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  await assertTicketCounterAccess(event, id) // only the owning agent (or supervisor/admin)
  const body = await readBody<{ serviceId?: number; priority?: boolean }>(event)
  const targetServiceId = Number(body?.serviceId)
  if (!targetServiceId) throw createError({ statusCode: 400, statusMessage: 'Service cible requis.' })

  const existing = await prisma.ticket.findUnique({ where: { id } })
  if (!existing) throw createError({ statusCode: 404, statusMessage: 'Ticket introuvable' })
  if (![TICKET_STATUS.CALLED, TICKET_STATUS.IN_PROGRESS].includes(existing.status as never)) {
    throw createError({ statusCode: 409, statusMessage: 'Seul un ticket en cours peut être transféré.' })
  }

  const target = await prisma.service.findUnique({ where: { id: targetServiceId } })
  if (!target) throw createError({ statusCode: 404, statusMessage: 'Service cible introuvable' })
  if (!target.active) throw createError({ statusCode: 409, statusMessage: 'Service cible inactif.' })

  const number = await generateTicketNumber(target.code)
  const ticket = await prisma.ticket.update({
    where: { id },
    data: {
      serviceId: targetServiceId,
      number,
      priority: body?.priority ?? existing.priority,
      status: TICKET_STATUS.WAITING,
      counterId: null,
      agentId: null,
      calledAt: null,
      startedAt: null
    },
    include: { service: true }
  })

  // Free the counter the ticket was being served at.
  let counter = null
  if (existing.counterId) {
    counter = await prisma.counter.update({
      where: { id: existing.counterId },
      data: { status: COUNTER_STATUS.OPEN },
      include: { service: true, agent: { select: { id: true, name: true } } }
    })
    broadcast('counter:status', { counter })
  }

  // Re-queued: appears in the target service's queue; old station view clears.
  broadcast('ticket:created', { ticket })
  broadcast('ticket:closed', { ticket })

  return { ticket, counter }
})
