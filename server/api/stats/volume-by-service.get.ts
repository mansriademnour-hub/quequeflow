// GET /api/stats/volume-by-service — ticket count per service over the period (bar chart).
export default defineEventHandler(async (event) => {
  const r = parseStatsRange(event)
  const services = await prisma.service.findMany({ select: { id: true, name: true, code: true } })
  const grouped = await prisma.ticket.groupBy({
    by: ['serviceId'],
    where: ticketWhere(r, r.from, r.to),
    _count: { _all: true }
  })
  const counts = new Map(grouped.map((g) => [g.serviceId, g._count._all]))
  return services
    .map((s) => ({ serviceId: s.id, service: s.name, code: s.code, count: counts.get(s.id) ?? 0 }))
    .sort((a, b) => b.count - a.count)
})
