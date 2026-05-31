// POST /api/agents — create a user (agent by default). Password is hashed (default "demo").
import { ROLE } from '~/shared/constants'

export default defineEventHandler(async (event) => {
  const b = (await readBody(event)) ?? {}
  if (!b.name || !b.username) throw createError({ statusCode: 400, statusMessage: 'Nom et identifiant requis' })
  try {
    return await prisma.user.create({
      data: {
        name: String(b.name),
        username: String(b.username),
        role: b.role ?? ROLE.AGENT,
        avatarUrl: b.avatarUrl ?? null,
        passwordHash: hashPassword(b.password ? String(b.password) : 'demo')
      },
      select: { id: true, name: true, username: true, role: true, avatarUrl: true }
    })
  } catch (e: unknown) {
    if ((e as { code?: string }).code === 'P2002') {
      throw createError({ statusCode: 409, statusMessage: 'Cet identifiant existe déjà' })
    }
    throw e
  }
})
