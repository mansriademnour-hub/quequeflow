// POST /api/services — create a service. Name + description are multilingual:
// FR (canonical) + EN + AR are all required so the kiosk/display can switch language.
export default defineEventHandler(async (event) => {
  const b = (await readBody(event)) ?? {}
  const required = ['name', 'nameEn', 'nameAr', 'description', 'descriptionEn', 'descriptionAr']
  if (!b.code) throw createError({ statusCode: 400, statusMessage: 'Code requis' })
  if (required.some((f) => !b[f] || !String(b[f]).trim())) {
    throw createError({ statusCode: 400, statusMessage: 'Nom et description requis en FR, EN et AR' })
  }
  try {
    return await prisma.service.create({
      data: {
        code: String(b.code).toUpperCase().slice(0, 2),
        name: String(b.name),
        nameEn: String(b.nameEn),
        nameAr: String(b.nameAr),
        description: String(b.description),
        descriptionEn: String(b.descriptionEn),
        descriptionAr: String(b.descriptionAr),
        icon: b.icon ?? null,
        estDurationMin: b.estDurationMin ? Number(b.estDurationMin) : 10,
        active: b.active ?? true
      }
    })
  } catch (e: unknown) {
    if ((e as { code?: string }).code === 'P2002') {
      throw createError({ statusCode: 409, statusMessage: 'Ce code service existe déjà' })
    }
    throw e
  }
})
