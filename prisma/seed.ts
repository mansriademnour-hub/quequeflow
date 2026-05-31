import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import {
  SERVICES,
  ROLE,
  COUNTER_STATUS,
  SESSION_STATUS,
  TICKET_STATUS
} from '../shared/constants'

const prisma = new PrismaClient()

// All demo accounts share the password "demo" (hashed).
const DEMO_HASH = bcrypt.hashSync('demo', 10)

const minsAgo = (m: number) => new Date(Date.now() - m * 60_000)

async function main() {
  // Clear in FK-safe order (idempotent re-seed)
  await prisma.agentSession.deleteMany()
  await prisma.ticket.deleteMany()
  await prisma.counter.deleteMany()
  await prisma.announcement.deleteMany()
  await prisma.user.deleteMany()
  await prisma.service.deleteMany()

  // Services
  const svc: Record<string, { id: number }> = {}
  for (const s of SERVICES) {
    svc[s.code] = await prisma.service.create({ data: s })
  }

  // Users — Algerian staff names. Usernames + password ("demo" via DEMO_HASH) are fixed
  // (login: admin / superviseur / agent1..agent4, all password "demo").
  await prisma.user.create({ data: { name: 'Sofiane Mansouri', username: 'admin', passwordHash: DEMO_HASH, role: ROLE.ADMIN } })
  await prisma.user.create({ data: { name: 'Amine Belkacem', username: 'superviseur', passwordHash: DEMO_HASH, role: ROLE.SUPERVISOR } })

  const agentDefs = [
    { name: 'Lamia Bouzid', username: 'agent1' },
    { name: 'Yacine Haddad', username: 'agent2' },
    { name: 'Nadia Cherif', username: 'agent3' },
    { name: 'Karim Khelifi', username: 'agent4' }
  ]
  const agents = []
  for (const a of agentDefs) {
    agents.push(await prisma.user.create({ data: { ...a, passwordHash: DEMO_HASH, role: ROLE.AGENT } }))
  }

  // Counters 01..08 — first 4 staffed (3 open, 1 on pause), rest closed
  const counters = []
  for (let i = 1; i <= 8; i++) {
    const label = String(i).padStart(2, '0')
    const agent = agents[i - 1] ?? null
    const status =
      i <= 3 ? COUNTER_STATUS.OPEN : i === 4 ? COUNTER_STATUS.PAUSE : COUNTER_STATUS.CLOSED
    const service = i <= 4 ? SERVICES[(i - 1) % SERVICES.length] : null
    counters.push(
      await prisma.counter.create({
        data: {
          label,
          status,
          serviceId: service ? svc[service.code].id : null,
          agentId: agent ? agent.id : null
        }
      })
    )
  }

  // Agent sessions for staffed agents
  for (let i = 0; i < 4; i++) {
    await prisma.agentSession.create({
      data: {
        userId: agents[i].id,
        counterId: counters[i].id,
        startedAt: minsAgo(240 - i * 30),
        status: i === 3 ? SESSION_STATUS.EN_PAUSE : SESSION_STATUS.EN_SERVICE
      }
    })
  }

  // Per-service daily ticket sequence -> "P042"
  const seq: Record<string, number> = {}
  const nextNum = (code: string) => {
    seq[code] = (seq[code] ?? 0) + 1
    return `${code}${String(seq[code]).padStart(3, '0')}`
  }

  // Completed history (feeds statistics) — spread over the last 4h
  for (let i = 0; i < 24; i++) {
    const s = SERVICES[i % SERVICES.length]
    const created = minsAgo(240 - i * 8)
    const called = new Date(created.getTime() + 6 * 60_000)
    const completed = new Date(called.getTime() + (5 + (i % 4) * 3) * 60_000)
    await prisma.ticket.create({
      data: {
        number: nextNum(s.code),
        serviceId: svc[s.code].id,
        priority: i % 7 === 0,
        status: TICKET_STATUS.COMPLETED,
        createdAt: created,
        calledAt: called,
        startedAt: called,
        completedAt: completed,
        counterId: counters[i % 4].id,
        agentId: agents[i % 4].id
      }
    })
  }

  // A couple of no-shows
  for (let i = 0; i < 2; i++) {
    const s = SERVICES[i]
    const created = minsAgo(120 - i * 20)
    await prisma.ticket.create({
      data: {
        number: nextNum(s.code),
        serviceId: svc[s.code].id,
        status: TICKET_STATUS.ABSENT,
        createdAt: created,
        calledAt: new Date(created.getTime() + 5 * 60_000),
        counterId: counters[i].id,
        agentId: agents[i].id
      }
    })
  }

  // Currently being served (active) on counters 01-02
  for (let i = 0; i < 2; i++) {
    const s = SERVICES[i]
    await prisma.ticket.create({
      data: {
        number: nextNum(s.code),
        serviceId: svc[s.code].id,
        status: TICKET_STATUS.IN_PROGRESS,
        createdAt: minsAgo(18 - i * 4),
        calledAt: minsAgo(3),
        startedAt: minsAgo(2),
        counterId: counters[i].id,
        agentId: agents[i].id
      }
    })
  }

  // Waiting queue (a couple flagged priority)
  const waitingPlan = ['I', 'P', 'P', 'E', 'L', 'S', 'R', 'P', 'E', 'I']
  for (let i = 0; i < waitingPlan.length; i++) {
    const code = waitingPlan[i]
    await prisma.ticket.create({
      data: {
        number: nextNum(code),
        serviceId: svc[code].id,
        priority: i === 0 || i === 4,
        status: TICKET_STATUS.WAITING,
        createdAt: minsAgo(40 - i * 3)
      }
    })
  }

  // Yesterday history — powers the supervisor trend deltas (today vs hier) and
  // the hourly chart's "Comparer à hier" toggle. ~35 completed tickets + ratings.
  const startYesterday = new Date()
  startYesterday.setDate(startYesterday.getDate() - 1)
  startYesterday.setHours(0, 0, 0, 0)
  const ydayAt = (h: number, m = 0) => new Date(startYesterday.getTime() + (h * 60 + m) * 60_000)
  let ydayCount = 0
  for (let h = 8; h <= 17; h++) {
    const perHour = 2 + ((h + 1) % 4) // 2..5 tickets/hour
    for (let k = 0; k < perHour; k++) {
      const s = SERVICES[(h + k) % SERVICES.length]
      const created = ydayAt(h, k * 7)
      const called = new Date(created.getTime() + 5 * 60_000)
      const completed = new Date(called.getTime() + (4 + (k % 4) * 2) * 60_000)
      const ci = (h + k) % 4
      const t = await prisma.ticket.create({
        data: {
          number: nextNum(s.code),
          serviceId: svc[s.code].id,
          status: TICKET_STATUS.COMPLETED,
          createdAt: created,
          calledAt: called,
          startedAt: called,
          completedAt: completed,
          counterId: counters[ci].id,
          agentId: agents[ci].id
        }
      })
      if (ydayCount % 2 === 0) {
        await prisma.rating.create({ data: { ticketId: t.id, score: 3 + (ydayCount % 3), createdAt: completed } })
      }
      ydayCount++
    }
  }

  // Announcements (public-display ticker) — trilingual FR / EN / AR
  const announcements = [
    {
      message: 'Le service État Civil ferme exceptionnellement à 16h30 ce vendredi.',
      messageEn: 'The Civil Registry service will close exceptionally at 4:30 PM this Friday.',
      messageAr: 'ستُغلق خدمة الحالة المدنية استثنائيًا في الساعة 4:30 مساءً هذا الجمعة.'
    },
    {
      message: 'Privilégiez les démarches en ligne sur le portail officiel pour gagner du temps.',
      messageEn: 'Prefer online procedures on the official portal to save time.',
      messageAr: 'يُفضَّل إنجاز المعاملات عبر البوابة الرسمية على الإنترنت لتوفير الوقت.'
    },
    {
      message: 'Pensez à préparer vos pièces justificatives avant votre passage au guichet.',
      messageEn: 'Remember to prepare your supporting documents before coming to the counter.',
      messageAr: 'يُرجى تحضير وثائقكم الثبوتية قبل التوجه إلى الشباك.'
    }
  ]
  for (const a of announcements) {
    await prisma.announcement.create({ data: a })
  }

  console.log('Seed complete:', {
    services: await prisma.service.count(),
    counters: await prisma.counter.count(),
    users: await prisma.user.count(),
    tickets: await prisma.ticket.count(),
    announcements: await prisma.announcement.count()
  })
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })
