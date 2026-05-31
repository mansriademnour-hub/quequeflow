// Role-based route guard. Public: / /login /kiosk /display.
// Protected: /admin (statistics, admin|supervisor), /admin/* CRUD (admin only),
//            /supervisor (admin|supervisor), /agent (admin|supervisor|agent).
export default defineNuxtRouteMiddleware(async (to) => {
  let required: string[] | null = null
  if (to.path === '/admin') required = ['admin', 'supervisor'] // statistics dashboard
  else if (to.path.startsWith('/admin')) required = ['admin'] // back-office CRUD
  else if (to.path === '/supervisor') required = ['admin', 'supervisor']
  else if (to.path === '/agent') required = ['admin', 'supervisor', 'agent']
  if (!required) return // public route

  const { user, ensure } = useAuth()
  await ensure()

  if (!user.value) return navigateTo(`/login?redirect=${encodeURIComponent(to.fullPath)}`)
  if (!required.includes(user.value.role)) return navigateTo('/login?denied=1')
})
