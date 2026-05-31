// POST /api/tickets — kiosk creates a ticket.
// Body: { serviceId: number, priority?: boolean }
// Returns: { ticket, peopleAhead, estimatedWaitMin }
import { TICKET_STATUS, COUNTER_STATUS } from '~/shared/constants'

export default defineEventHandler(async (event) => {
  const body = await readBody<{ serviceId?: number; priority?: boolean }>(event)
  const serviceId = Number(body?.serviceId)
  const priority = Boolean(body?.priority)

  if (!serviceId) {
    throw createError({ statusCode: 400, statusMessage: 'serviceId requis' })
  }

  const service = await prisma.service.findUnique({ where: { id: serviceId } })
  if (!service || !service.active) {
    throw createError({ statusCode: 404, statusMessage: 'Service introuvable' })
  }

  const number = await generateTicketNumber(service.code)
  const ticket = await prisma.ticket.create({
    data: { number, serviceId, priority, status: TICKET_STATUS.WAITING },
    include: { service: true }
  })

  // People ahead in this service, priority-aware.
  // All existing waiting tickets were created before this one, so a standard
  // ticket waits behind everyone; a priority ticket only waits behind other
  // priority tickets.
  const waiting = await prisma.ticket.findMany({
    where: { serviceId, status: TICKET_STATUS.WAITING, id: { not: ticket.id } },
    select: { priority: true }
  })
  const peopleAhead = waiting.filter((w) => w.priority || !priority).length

  // Estimate wait using the number of counters currently serving this service
  // as parallel lanes (fallback to 1).
  const openCounters = await prisma.counter.count({
    where: { serviceId, status: { in: [COUNTER_STATUS.OPEN, COUNTER_STATUS.BUSY] } }
  })
  const lanes = Math.max(1, openCounters)
  const estimatedWaitMin = Math.ceil(peopleAhead / lanes) * service.estDurationMin

  // Notify the agent queue / supervisor / display (next-up list) in real time.
  broadcast('ticket:created', { ticket })

  return { ticket, peopleAhead, estimatedWaitMin }
})
