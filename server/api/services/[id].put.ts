// PUT /api/services/:id — update a service.
export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const b = (await readBody(event)) ?? {}
  const data: Record<string, unknown> = {}
  // Multilingual name + description (FR canonical + EN + AR). Any of these present in
  // the body must be non-empty — the admin edit form always sends all six, so this
  // enforces the "required in every language" rule without breaking partial updates.
  const content = ['name', 'nameEn', 'nameAr', 'description', 'descriptionEn', 'descriptionAr'] as const
  if (content.some((f) => f in b && !String(b[f] ?? '').trim())) {
    throw createError({ statusCode: 400, statusMessage: 'Nom et description requis en FR, EN et AR' })
  }
  for (const k of [...content, 'icon'] as const) if (k in b) data[k] = b[k]
  if ('code' in b) data.code = String(b.code).toUpperCase().slice(0, 2)
  if ('estDurationMin' in b) data.estDurationMin = Number(b.estDurationMin)
  if ('active' in b) data.active = Boolean(b.active)
  try {
    return await prisma.service.update({ where: { id }, data })
  } catch (e: unknown) {
    if ((e as { code?: string }).code === 'P2002') {
      throw createError({ statusCode: 409, statusMessage: 'Ce code service existe déjà' })
    }
    throw e
  }
})
