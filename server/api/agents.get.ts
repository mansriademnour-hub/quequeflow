// GET /api/agents — users with the agent role (for counter assignment).
import { ROLE } from '~/shared/constants'

export default defineEventHandler(async () => {
  return prisma.user.findMany({
    where: { role: ROLE.AGENT },
    select: { id: true, name: true, username: true, role: true, avatarUrl: true },
    orderBy: { name: 'asc' }
  })
})
