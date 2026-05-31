// DELETE /api/agents/:id — detach tickets/counters + remove sessions, then delete the user.
export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  await prisma.ticket.updateMany({ where: { agentId: id }, data: { agentId: null } })
  await prisma.counter.updateMany({ where: { agentId: id }, data: { agentId: null } })
  await prisma.agentSession.deleteMany({ where: { userId: id } })
  await prisma.user.delete({ where: { id } })
  return { ok: true }
})
