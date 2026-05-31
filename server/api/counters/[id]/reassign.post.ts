// POST /api/counters/:id/reassign — supervisor sets a counter's agent, service and/or status.
// Body: { agentId?: number|null, serviceId?: number|null, status?: string }
import { COUNTER_STATUS } from '~/shared/constants'

const VALID_STATUS = Object.values(COUNTER_STATUS) as string[]

export default defineEventHandler(async (event) => {
  requireRole(event, 'supervisor', 'admin') // reassigning agents/services is a supervisor function
  const id = Number(getRouterParam(event, 'id'))
  const body = (await readBody<{ agentId?: number | null; serviceId?: number | null; status?: string }>(event)) ?? {}

  const data: { agentId?: number | null; serviceId?: number | null; status?: string; pausedAt?: Date | null } = {}
  if ('agentId' in body) data.agentId = body.agentId == null ? null : Number(body.agentId)
  if ('serviceId' in body) data.serviceId = body.serviceId == null ? null : Number(body.serviceId)
  if (body.status) {
    if (!VALID_STATUS.includes(body.status)) {
      throw createError({ statusCode: 400, statusMessage: 'Statut invalide' })
    }
    data.status = body.status
    // Stamp/clear when the counter enters or leaves pause (for "en pause depuis X min").
    data.pausedAt = body.status === COUNTER_STATUS.PAUSE ? new Date() : null
  }

  const counter = await prisma.counter.update({
    where: { id },
    data,
    include: { service: true, agent: { select: { id: true, name: true } } }
  })
  broadcast('counter:status', { counter })
  return counter
})
