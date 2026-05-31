// POST /api/alerts/broadcast — supervisor pushes a staff alert to all agent
// screens. Records it as an (inactive) Announcement for audit — inactive so it
// does NOT appear on the public-display ticker — and emits `alert:broadcast`
// which the agent/supervisor screens surface as a transient banner.
export default defineEventHandler(async (event) => {
  const body = await readBody<{ message?: string }>(event)
  const message = (body?.message || 'Renfort demandé : merci de prioriser les files en surcharge.').trim()

  const announcement = await prisma.announcement.create({
    data: { message, active: false }
  })

  broadcast('alert:broadcast', { id: announcement.id, message, at: new Date().toISOString() })

  return { ok: true, announcement }
})
