// GET /api/stats/hourly?day=today|yesterday — tickets generated per hour
// (business hours 8h–18h). `day=yesterday` powers the chart's comparison toggle.
export default defineEventHandler(async (event) => {
  const day = getQuery(event).day === 'yesterday' ? 'yesterday' : 'today'

  const start = new Date()
  start.setHours(0, 0, 0, 0)
  if (day === 'yesterday') start.setDate(start.getDate() - 1)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)

  const tickets = await prisma.ticket.findMany({
    where: { createdAt: { gte: start, lt: end } },
    select: { createdAt: true }
  })

  const hours: { hour: number; count: number }[] = []
  for (let h = 8; h <= 18; h++) hours.push({ hour: h, count: 0 })
  for (const t of tickets) {
    const bucket = hours.find((x) => x.hour === new Date(t.createdAt).getHours())
    if (bucket) bucket.count++
  }
  return hours
})
