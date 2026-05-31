// POST /api/counters — create a counter.
import { COUNTER_STATUS } from '~/shared/constants'

export default defineEventHandler(async (event) => {
  const b = (await readBody(event)) ?? {}
  if (!b.label) throw createError({ statusCode: 400, statusMessage: 'Libellé requis' })
  try {
    return await prisma.counter.create({
      data: {
        label: String(b.label),
        status: b.status ?? COUNTER_STATUS.CLOSED,
        serviceId: b.serviceId ? Number(b.serviceId) : null,
        agentId: b.agentId ? Number(b.agentId) : null
      },
      include: { service: true, agent: { select: { id: true, name: true } } }
    })
  } catch (e: unknown) {
    if ((e as { code?: string }).code === 'P2002') {
      throw createError({ statusCode: 409, statusMessage: 'Ce libellé de guichet existe déjà' })
    }
    throw e
  }
})
