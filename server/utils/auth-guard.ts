// Server-side authorization guards for agent/counter actions. Auto-imported by Nitro.
// The page middleware only gates navigation by role — these enforce auth + counter
// ownership at the API, so an agent cannot drive another agent's counter (even via curl).
import type { H3Event } from 'h3'
import { ROLE } from '~/shared/constants'
import type { SessionUser } from './session'

// 401 unless a valid signed session is present.
export function requireUser(event: H3Event): SessionUser {
  const u = getUserSession(event)
  if (!u) throw createError({ statusCode: 401, statusMessage: 'Authentification requise.' })
  return u
}

// 401/403 unless the session user has one of the given roles.
export function requireRole(event: H3Event, ...roles: string[]): SessionUser {
  const u = requireUser(event)
  if (!roles.includes(u.role)) {
    throw createError({ statusCode: 403, statusMessage: 'Accès refusé pour votre rôle.' })
  }
  return u
}

const isPrivileged = (role: string) => role === ROLE.ADMIN || role === ROLE.SUPERVISOR

// Admin/supervisor may act on any counter; an agent only on the counter assigned to
// them. 403 otherwise. This is what stops one agent operating another's station.
export async function assertCounterAccess(event: H3Event, counterId: number): Promise<SessionUser> {
  const u = requireUser(event)
  if (isPrivileged(u.role)) return u
  const counter = await prisma.counter.findUnique({ where: { id: counterId }, select: { agentId: true } })
  if (!counter || counter.agentId !== u.id) {
    throw createError({ statusCode: 403, statusMessage: 'Vous ne pouvez agir que sur votre guichet.' })
  }
  return u
}

// Same rule, resolved through a ticket's current counter (for ticket actions).
export async function assertTicketCounterAccess(event: H3Event, ticketId: number): Promise<SessionUser> {
  const u = requireUser(event)
  if (isPrivileged(u.role)) return u
  const ticket = await prisma.ticket.findUnique({ where: { id: ticketId }, select: { counterId: true } })
  if (!ticket || ticket.counterId == null) {
    throw createError({ statusCode: 403, statusMessage: 'Vous ne pouvez agir que sur votre guichet.' })
  }
  return assertCounterAccess(event, ticket.counterId)
}
