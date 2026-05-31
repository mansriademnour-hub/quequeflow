// POST /api/tickets/:id/recall — re-announce the current ticket (no status change).
export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  await assertTicketCounterAccess(event, id) // only the owning agent (or supervisor/admin)
  const ticket = await prisma.ticket.findUnique({
    where: { id },
    include: { service: true, counter: true }
  })
  if (!ticket) throw createError({ statusCode: 404, statusMessage: 'Ticket introuvable' })

  broadcast('ticket:recalled', { ticket, counter: ticket.counter })
  return { ok: true, ticket }
})
