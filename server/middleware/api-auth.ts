// Centralized API authorization for back-office surfaces. Page middleware only
// gates navigation by role — this gates the API itself so privileged endpoints
// aren't reachable by an unauthenticated/agent caller via curl.
//
// Scope (everything else — public GETs, kiosk POST /api/tickets, auth, the
// counter/ticket action endpoints already guarded inline — is left untouched):
//   • services / agents / announcements  MUTATIONS (POST/PUT/DELETE) → admin
//   • /api/demo/*  and  /api/stats/*  (any method)                   → supervisor | admin
const ADMIN_CRUD = ['/api/services', '/api/agents', '/api/announcements']
const MUTATIONS = ['POST', 'PUT', 'PATCH', 'DELETE']

export default defineEventHandler((event) => {
  const path = getRequestURL(event).pathname
  if (!path.startsWith('/api/')) return

  if (path.startsWith('/api/demo/') || path.startsWith('/api/stats/')) {
    requireRole(event, 'supervisor', 'admin')
    return
  }

  if (
    MUTATIONS.includes(event.method) &&
    ADMIN_CRUD.some((p) => path === p || path.startsWith(p + '/'))
  ) {
    requireRole(event, 'admin')
  }
})
