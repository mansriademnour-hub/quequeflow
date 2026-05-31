// Signed-cookie sessions (HMAC-SHA256). Auto-imported by Nitro.
import { createHmac, timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'

const COOKIE = 'qf_session'

export interface SessionUser { id: number; role: string; name: string }

function sign(payload: string): string {
  const secret = useRuntimeConfig().sessionSecret as string
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

export function setUserSession(event: H3Event, user: SessionUser) {
  const payload = Buffer.from(JSON.stringify({ id: user.id, role: user.role, name: user.name })).toString('base64url')
  setCookie(event, COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 8
  })
}

export function clearUserSession(event: H3Event) {
  deleteCookie(event, COOKIE, { path: '/' })
}

export function getUserSession(event: H3Event): SessionUser | null {
  const v = getCookie(event, COOKIE)
  if (!v) return null
  const [payload, sig] = v.split('.')
  if (!payload || !sig) return null
  const expected = sign(payload)
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString())
  } catch {
    return null
  }
}
