// GET /api/display — data for the public waiting-room screen:
//  - calls: currently-active tickets (called/in progress) with their counter, newest first
//  - upcoming: waiting tickets GROUPED BY SERVICE so a citizen sees their position
//    within their own service queue (not a meaningless global list)
import { TICKET_STATUS } from '~/shared/constants'

// How many ticket numbers to show per service block on the TV (the rest become "+N").
const PER_SERVICE = 5

export default defineEventHandler(async () => {
  const calls = await prisma.ticket.findMany({
    where: {
      status: { in: [TICKET_STATUS.CALLED, TICKET_STATUS.IN_PROGRESS] },
      counterId: { not: null }
    },
    orderBy: { calledAt: 'desc' },
    take: 3,
    include: {
      counter: { select: { label: true } },
      service: { select: { name: true, nameEn: true, nameAr: true } }
    }
  })

  // All waiting tickets in real call order (priority first, then FIFO).
  const waiting = await prisma.ticket.findMany({
    where: { status: TICKET_STATUS.WAITING },
    orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
    include: {
      service: {
        select: { id: true, name: true, nameEn: true, nameAr: true, code: true, icon: true }
      }
    }
  })

  // Group by service, preserving call order within each group.
  // Carry the localized name variants so the display can switch language client-side.
  interface Group {
    serviceId: number
    name: string
    nameEn: string | null
    nameAr: string | null
    code: string
    icon: string | null
    waitingCount: number
    tickets: { id: number; number: string; priority: boolean }[]
  }
  const groups = new Map<number, Group>()
  for (const t of waiting) {
    const s = t.service
    let g = groups.get(s.id)
    if (!g) {
      g = {
        serviceId: s.id,
        name: s.name,
        nameEn: s.nameEn,
        nameAr: s.nameAr,
        code: s.code,
        icon: s.icon,
        waitingCount: 0,
        tickets: []
      }
      groups.set(s.id, g)
    }
    g.waitingCount++
    if (g.tickets.length < PER_SERVICE) {
      g.tickets.push({ id: t.id, number: t.number, priority: t.priority })
    }
  }
  // Stable ordering by service code so each service always sits in the same spot.
  const upcoming = [...groups.values()].sort((a, b) => a.code.localeCompare(b.code))

  return { calls, upcoming }
})
