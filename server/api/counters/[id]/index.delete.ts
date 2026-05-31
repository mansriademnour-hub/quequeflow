// DELETE /api/counters/:id — detach tickets/sessions then delete.
export default defineEventHandler(async (event) => {
  requireRole(event, 'admin') // counter CRUD is admin back-office
  const id = Number(getRouterParam(event, 'id'))
  await prisma.ticket.updateMany({ where: { counterId: id }, data: { counterId: null } })
  await prisma.agentSession.updateMany({ where: { counterId: id }, data: { counterId: null } })
  await prisma.counter.delete({ where: { id } })
  return { ok: true }
})
