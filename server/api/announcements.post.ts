// POST /api/announcements — create a ticker message (multilingual: FR + EN + AR).
export default defineEventHandler(async (event) => {
  const b = (await readBody(event)) ?? {}
  if (['message', 'messageEn', 'messageAr'].some((f) => !b[f] || !String(b[f]).trim())) {
    throw createError({ statusCode: 400, statusMessage: 'Message requis en FR, EN et AR' })
  }
  const announcement = await prisma.announcement.create({
    data: {
      message: String(b.message),
      messageEn: String(b.messageEn),
      messageAr: String(b.messageAr),
      active: b.active ?? true
    }
  })
  broadcast('announcement:update', { announcement })
  return announcement
})
