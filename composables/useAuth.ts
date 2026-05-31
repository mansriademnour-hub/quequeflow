// Client auth state (SSR-aware). user is cached in useState; ensure() loads it once.
interface AuthUser { id: number; name: string; role: string; counterId: number | null }

export function useAuth() {
  const user = useState<AuthUser | null>('auth_user', () => null)
  const loaded = useState<boolean>('auth_loaded', () => false)

  const ensure = async () => {
    if (loaded.value) return
    try {
      user.value = await useRequestFetch()('/api/auth/me')
    } catch {
      user.value = null
    }
    loaded.value = true
  }
  const login = async (username: string, password: string) => {
    user.value = await $fetch<AuthUser>('/api/auth/login', { method: 'POST', body: { username, password } })
    loaded.value = true
    return user.value
  }
  const logout = async () => {
    await $fetch('/api/auth/logout', { method: 'POST' })
    user.value = null
    loaded.value = true
  }

  return { user, ensure, login, logout }
}
