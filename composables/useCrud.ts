// Generic CRUD helper for the admin tables. `base` is the collection endpoint
// (e.g. '/api/services'); create POSTs to base, update/delete hit base/:id.
export function useCrud<T extends { id: number }>(base: string, listUrl?: string) {
  const items = ref<T[]>([])
  const loading = ref(false)
  const error = ref('')

  async function load() {
    loading.value = true
    error.value = ''
    try {
      items.value = await $fetch<T[]>(listUrl ?? base)
    } catch (e: unknown) {
      error.value = msg(e)
    } finally {
      loading.value = false
    }
  }
  async function create(body: Record<string, unknown>) {
    await run(() => $fetch(base, { method: 'POST', body }))
  }
  async function update(id: number, body: Record<string, unknown>) {
    await run(() => $fetch(`${base}/${id}`, { method: 'PUT', body }))
  }
  async function remove(id: number) {
    await run(() => $fetch(`${base}/${id}`, { method: 'DELETE' }))
  }
  async function run(fn: () => Promise<unknown>) {
    error.value = ''
    try {
      await fn()
      await load()
    } catch (e: unknown) {
      error.value = msg(e)
      throw e
    }
  }
  function msg(e: unknown) {
    const err = e as { data?: { statusMessage?: string; message?: string }; statusMessage?: string }
    return err?.data?.statusMessage || err?.data?.message || err?.statusMessage || 'Erreur'
  }

  return { items, loading, error, load, create, update, remove }
}
