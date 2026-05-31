// GET /api/services — active services for the kiosk picker and admin filters.
// GET /api/services?all=1 — full list incl. inactive (admin management, so a
// deactivated service stays visible and can be re-activated).
export default defineEventHandler(async (event) => {
  if (getQuery(event).all) {
    return prisma.service.findMany({ orderBy: { id: 'asc' } })
  }
  return prisma.service.findMany({
    where: { active: true },
    orderBy: { id: 'asc' },
    select: {
      id: true,
      code: true,
      name: true,
      nameEn: true,
      nameAr: true,
      description: true,
      descriptionEn: true,
      descriptionAr: true,
      icon: true,
      estDurationMin: true
    }
  })
})
