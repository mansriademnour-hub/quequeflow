// Demo-Mode traffic generator: on a timer, auto-creates tickets, calls them at
// open counters, and closes some — so the display/supervisor/charts move on their
// own during a live demo. Auto-imported by Nitro; handle kept on globalThis.
import { TICKET_STATUS, COUNTER_STATUS } from '~/shared/constants'

const g = globalThis as unknown as { __qfDemo?: ReturnType<typeof setInterval> | null }

export function isDemoRunning() {
  return !!g.__qfDemo
}

async function tick() {
  // 1) Occasionally issue a new ticket.
  if (Math.random() < 0.7) {
    const services = await prisma.service.findMany({ where: { active: true } })
    if (services.length) {
      const s = services[Math.floor(Math.random() * services.length)]
      const number = await generateTicketNumber(s.code)
      const ticket = await prisma.ticket.create({
        data: { number, serviceId: s.id, priority: Math.random() < 0.15, status: TICKET_STATUS.WAITING },
        include: { service: true }
      })
      broadcast('ticket:created', { ticket })
    }
  }

  // 2) Advance each staffed open/busy counter.
  const counters = await prisma.counter.findMany({
    where: { status: { in: [COUNTER_STATUS.OPEN, COUNTER_STATUS.BUSY] }, serviceId: { not: null } }
  })
  for (const c of counters) {
    const active = await prisma.ticket.findFirst({
      where: { counterId: c.id, status: { in: [TICKET_STATUS.CALLED, TICKET_STATUS.IN_PROGRESS] } }
    })
    if (active) {
      // 45% chance to finish the current ticket
      if (Math.random() < 0.45) {
        const ticket = await prisma.ticket.update({
          where: { id: active.id },
          data: { status: TICKET_STATUS.COMPLETED, completedAt: new Date() },
          include: { service: true }
        })
        const counter = await prisma.counter.update({
          where: { id: c.id },
          data: { status: COUNTER_STATUS.OPEN },
          include: { service: true, agent: { select: { id: true, name: true } } }
        })
        broadcast('ticket:closed', { ticket })
        broadcast('counter:status', { counter })
      }
    } else {
      // call the next waiting ticket for this service
      const next = await prisma.ticket.findFirst({
        where: { serviceId: c.serviceId!, status: TICKET_STATUS.WAITING },
        orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }]
      })
      if (next) {
        const now = new Date()
        const ticket = await prisma.ticket.update({
          where: { id: next.id },
          data: { status: TICKET_STATUS.CALLED, calledAt: now, startedAt: now, counterId: c.id, agentId: c.agentId ?? undefined },
          include: { service: true }
        })
        const counter = await prisma.counter.update({
          where: { id: c.id },
          data: { status: COUNTER_STATUS.BUSY },
          include: { service: true, agent: { select: { id: true, name: true } } }
        })
        broadcast('ticket:called', { ticket, counter })
        broadcast('counter:status', { counter })
      }
    }
  }
}

export function startDemo() {
  if (g.__qfDemo) return
  g.__qfDemo = setInterval(() => {
    tick().catch((e) => console.error('[demo] tick error', e))
  }, 3000)
}

export function stopDemo() {
  if (g.__qfDemo) {
    clearInterval(g.__qfDemo)
    g.__qfDemo = null
  }
}
