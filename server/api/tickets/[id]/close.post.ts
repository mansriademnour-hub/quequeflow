// POST /api/tickets/:id/close — finalize the served ticket and free the counter.
import { TICKET_STATUS, COUNTER_STATUS } from '~/shared/constants'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  await assertTicketCounterAccess(event, id) // only the owning agent (or supervisor/admin)
  const existing = await prisma.ticket.findUnique({ where: { id } })
  if (!existing) throw createError({ statusCode: 404, statusMessage: 'Ticket introuvable' })

  const ticket = await prisma.ticket.update({
    where: { id },
    data: { status: TICKET_STATUS.COMPLETED, completedAt: new Date() },
    include: { service: true }
  })

  let counter = null
  if (existing.counterId) {
    counter = await prisma.counter.update({
      where: { id: existing.counterId },
      data: { status: COUNTER_STATUS.OPEN },
      include: { service: true, agent: { select: { id: true, name: true } } }
    })
    broadcast('counter:status', { counter })
  }

  broadcast('ticket:closed', { ticket })
  return { ticket, counter }
})
