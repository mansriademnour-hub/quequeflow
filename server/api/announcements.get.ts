// GET /api/announcements — active ticker messages (kiosk + public display).
// GET /api/announcements?all=1 — full list incl. inactive (admin).
export default defineEventHandler(async (event) => {
  if (getQuery(event).all) {
    return prisma.announcement.findMany({ orderBy: { createdAt: 'desc' } })
  }
  return prisma.announcement.findMany({
    where: { active: true },
    orderBy: { createdAt: 'asc' },
    select: { id: true, message: true, messageEn: true, messageAr: true }
  })
})
