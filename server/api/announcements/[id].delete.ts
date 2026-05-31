// DELETE /api/announcements/:id
export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  await prisma.announcement.delete({ where: { id } })
  broadcast('announcement:update', { deletedId: id })
  return { ok: true }
})
