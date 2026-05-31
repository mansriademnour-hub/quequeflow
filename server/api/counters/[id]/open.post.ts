// POST /api/counters/:id/open — supervisor opens a counter.
import { COUNTER_STATUS } from '~/shared/constants'

export default defineEventHandler(async (event) => {
  const id = Number(getRouterParam(event, 'id'))
  await assertCounterAccess(event, id) // agent → own counter only; supervisor/admin → any
  const counter = await prisma.counter.update({
    where: { id },
    data: { status: COUNTER_STATUS.OPEN, pausedAt: null },
    include: { service: true, agent: { select: { id: true, name: true } } }
  })
  broadcast('counter:status', { counter })
  return counter
})
