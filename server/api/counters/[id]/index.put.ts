// PUT /api/counters/:id — admin edit (label/status/service/agent). Broadcasts the change.
export default defineEventHandler(async (event) => {
  requireRole(event, 'admin') // counter CRUD is admin back-office
  const id = Number(getRouterParam(event, 'id'))
  const b = (await readBody(event)) ?? {}
  const data: Record<string, unknown> = {}
  if ('label' in b) data.label = String(b.label)
  if ('status' in b) data.status = String(b.status)
  if ('serviceId' in b) data.serviceId = b.serviceId ? Number(b.serviceId) : null
  if ('agentId' in b) data.agentId = b.agentId ? Number(b.agentId) : null
  try {
    const counter = await prisma.counter.update({
      where: { id },
      data,
      include: { service: true, agent: { select: { id: true, name: true } } }
    })
    broadcast('counter:status', { counter })
    return counter
  } catch (e: unknown) {
    if ((e as { code?: string }).code === 'P2002') {
      throw createError({ statusCode: 409, statusMessage: 'Ce libellé de guichet existe déjà' })
    }
    throw e
  }
})
