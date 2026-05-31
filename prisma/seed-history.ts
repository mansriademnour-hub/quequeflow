// Additive, non-destructive injector for "yesterday" history. Used to enrich a
// live dev DB (which can't be reset because Prisma blocks migrate-reset for AI)
// so the supervisor trend deltas + hourly "Comparer à hier" toggle have data.
// Safe to run repeatedly — it skips if yesterday tickets already exist.
//   npx tsx prisma/seed-history.ts
import { PrismaClient } from '@prisma/client'
import { TICKET_STATUS } from '../shared/constants'

const prisma = new PrismaClient()

async function main() {
  const startYesterday = new Date()
  startYesterday.setDate(startYesterday.getDate() - 1)
  startYesterday.setHours(0, 0, 0, 0)
  const startToday = new Date(startYesterday)
  startToday.setDate(startToday.getDate() + 1)

  const existing = await prisma.ticket.count({
    where: { createdAt: { gte: startYesterday, lt: startToday } }
  })
  if (existing > 0) {
    console.log(`Yesterday already has ${existing} tickets — skipping injection.`)
    return
  }

  const services = await prisma.service.findMany({ orderBy: { id: 'asc' } })
  const counters = await prisma.counter.findMany({ orderBy: { id: 'asc' }, take: 4 })
  const agents = await prisma.user.findMany({ where: { role: 'agent' }, orderBy: { id: 'asc' }, take: 4 })
  if (!services.length || counters.length < 1 || agents.length < 1) {
    console.error('Base data missing (services/counters/agents). Run the main seed first.')
    return
  }

  const ydayAt = (h: number, m = 0) => new Date(startYesterday.getTime() + (h * 60 + m) * 60_000)
  let n = 0
  let rated = 0
  for (let h = 8; h <= 17; h++) {
    const perHour = 2 + ((h + 1) % 4) // 2..5 tickets/hour
    for (let k = 0; k < perHour; k++) {
      const s = services[(h + k) % services.length]
      const created = ydayAt(h, k * 7)
      const called = new Date(created.getTime() + 5 * 60_000)
      const completed = new Date(called.getTime() + (4 + (k % 4) * 2) * 60_000)
      const ci = (h + k) % counters.length
      const ai = (h + k) % agents.length
      const t = await prisma.ticket.create({
        data: {
          number: `${s.code}${String(n + 1).padStart(3, '0')}`,
          serviceId: s.id,
          status: TICKET_STATUS.COMPLETED,
          createdAt: created,
          calledAt: called,
          startedAt: called,
          completedAt: completed,
          counterId: counters[ci].id,
          agentId: agents[ai].id
        }
      })
      if (n % 2 === 0) {
        await prisma.rating.create({ data: { ticketId: t.id, score: 3 + (n % 3), createdAt: completed } })
        rated++
      }
      n++
    }
  }
  console.log(`Injected ${n} yesterday tickets (${rated} rated).`)
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })
