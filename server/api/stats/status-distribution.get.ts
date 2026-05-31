// GET /api/stats/status-distribution — ticket outcome breakdown over the period (doughnut/bars).
export default defineEventHandler(async (event) => {
  const r = parseStatsRange(event)
  const grouped = await prisma.ticket.groupBy({
    by: ['status'],
    where: ticketWhere(r, r.from, r.to),
    _count: { _all: true }
  })
  const total = grouped.reduce((sum, g) => sum + g._count._all, 0)
  return {
    total,
    byStatus: grouped
      .map((g) => ({
        status: g.status,
        count: g._count._all,
        pct: total ? Math.round((g._count._all / total) * 1000) / 10 : 0
      }))
      .sort((a, b) => b.count - a.count)
  }
})
