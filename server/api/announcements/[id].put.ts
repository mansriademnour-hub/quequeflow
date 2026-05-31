// PUT /api/announcements/:id — update a ticker message.
export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const b = (await readBody(event)) ?? {}
  const data: Record<string, unknown> = {}
  // Multilingual message — non-empty if present (admin form sends all three).
  const langs = ['message', 'messageEn', 'messageAr'] as const
  if (langs.some((f) => f in b && !String(b[f] ?? '').trim())) {
    throw createError({ statusCode: 400, statusMessage: 'Message requis en FR, EN et AR' })
  }
  for (const k of langs) if (k in b) data[k] = String(b[k])
  if ('active' in b) data.active = Boolean(b.active)
  const announcement = await prisma.announcement.update({ where: { id }, data })
  broadcast('announcement:update', { announcement })
  return announcement
})
