// PUT /api/agents/:id — update a user (optional password reset).
export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  const b = (await readBody(event)) ?? {}
  const data: Record<string, unknown> = {}
  for (const k of ['name', 'username', 'role', 'avatarUrl'] as const) if (k in b) data[k] = b[k]
  if (b.password) data.passwordHash = hashPassword(String(b.password))
  try {
    return await prisma.user.update({
      where: { id },
      data,
      select: { id: true, name: true, username: true, role: true, avatarUrl: true }
    })
  } catch (e: unknown) {
    if ((e as { code?: string }).code === 'P2002') {
      throw createError({ statusCode: 409, statusMessage: 'Cet identifiant existe déjà' })
    }
    throw e
  }
})
