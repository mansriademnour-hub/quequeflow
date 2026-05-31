// GET /api/auth/me — current session user (null if not logged in).
import { ROLE } from '~/shared/constants'

export default defineEventHandler(async (event) => {
  const s = getUserSession(event)
  if (!s) return null
  let counterId: number | null = null
  if (s.role === ROLE.AGENT) {
    const c = await prisma.counter.findFirst({ where: { agentId: s.id }, select: { id: true } })
    counterId = c?.id ?? null
  }
  return { id: s.id, name: s.name, role: s.role, counterId }
})
