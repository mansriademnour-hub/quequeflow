// GET /api/stats/alerts — services whose oldest waiting ticket exceeds the wait threshold.
import { TICKET_STATUS, COUNTER_STATUS, WAIT_ALERT_THRESHOLD_MIN } from '~/shared/constants'

export default defineEventHandler(async () => {
  const services = await prisma.service.findMany({ where: { active: true }, select: { id: true, name: true } })
  const alerts: {
    serviceId: number
    service: string
    maxWaitMin: number
    waitingCount: number
    openCounters: number
    severity: 'critical' | 'warning'
  }[] = []

  for (const s of services) {
    const waiting = await prisma.ticket.findMany({
      where: { serviceId: s.id, status: TICKET_STATUS.WAITING },
      select: { createdAt: true }
    })
    if (!waiting.length) continue
    const maxWaitMin = Math.round(
      Math.max(...waiting.map((t) => (Date.now() - new Date(t.createdAt).getTime()) / 60000))
    )
    if (maxWaitMin >= WAIT_ALERT_THRESHOLD_MIN) {
      const openCounters = await prisma.counter.count({
        where: { serviceId: s.id, status: { in: [COUNTER_STATUS.OPEN, COUNTER_STATUS.BUSY] } }
      })
      alerts.push({
        serviceId: s.id,
        service: s.name,
        maxWaitMin,
        waitingCount: waiting.length,
        openCounters,
        severity: maxWaitMin >= 30 ? 'critical' : 'warning'
      })
    }
  }

  alerts.sort((a, b) => b.maxWaitMin - a.maxWaitMin)
  return alerts
})
