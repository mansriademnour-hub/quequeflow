// POST /api/auth/login { username, password }
import { ROLE } from '~/shared/constants'

export default defineEventHandler(async (event) => {
  const { username, password } = (await readBody(event)) ?? {}
  if (!username || !password) throw createError({ statusCode: 400, message: 'Identifiant et mot de passe requis' })

  const user = await prisma.user.findUnique({ where: { username: String(username) } })
  if (!user || !verifyPassword(String(password), user.passwordHash)) {
    throw createError({ statusCode: 401, message: 'Identifiants invalides' })
  }

  setUserSession(event, user)

  // Agents resolve to their assigned counter (for the agent workstation).
  let counterId: number | null = null
  if (user.role === ROLE.AGENT) {
    const c = await prisma.counter.findFirst({ where: { agentId: user.id }, select: { id: true } })
    counterId = c?.id ?? null
  }
  return { id: user.id, name: user.name, role: user.role, counterId }
})
