// POST /api/tickets/:id/rate — capture the citizen's satisfaction (1..5) for a
// served ticket. Idempotent: re-rating updates the existing row (one per ticket).
export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  await assertTicketCounterAccess(event, id) // only the owning agent (or supervisor/admin)
  const body = await readBody<{ score?: number }>(event)
  const score = Math.round(Number(body?.score))
  if (!score || score < 1 || score > 5) {
    throw createError({ statusCode: 400, statusMessage: 'Note invalide (1 à 5).' })
  }

  const ticket = await prisma.ticket.findUnique({ where: { id } })
  if (!ticket) throw createError({ statusCode: 404, statusMessage: 'Ticket introuvable' })

  const rating = await prisma.rating.upsert({
    where: { ticketId: id },
    create: { ticketId: id, score },
    update: { score }
  })

  // Lets the supervisor "Satisfaction Live" KPI update immediately.
  broadcast('rating:created', { ticketId: id, score })

  return { rating }
})
