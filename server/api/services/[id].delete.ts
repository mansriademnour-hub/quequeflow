// DELETE /api/services/:id — delete a service (blocked if tickets reference it).
export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const ticketCount = await prisma.ticket.count({ where: { serviceId: id } })
  if (ticketCount > 0) {
    throw createError({
      statusCode: 409,
      statusMessage: `Suppression impossible : ${ticketCount} ticket(s) liés. Désactivez le service à la place.`
    })
  }
  await prisma.counter.updateMany({ where: { serviceId: id }, data: { serviceId: null } })
  await prisma.service.delete({ where: { id } })
  return { ok: true }
})
