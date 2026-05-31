// GET /api/queue[?serviceId=] — waiting tickets, priority-first then FIFO.
import { TICKET_STATUS } from '~/shared/constants'

export default defineEventHandler(async (event) => {
  const { serviceId } = getQuery(event)
  const where: { status: string; serviceId?: number } = { status: TICKET_STATUS.WAITING }
  if (serviceId) where.serviceId = Number(serviceId)

  return prisma.ticket.findMany({
    where,
    orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
    include: { service: true }
  })
})
