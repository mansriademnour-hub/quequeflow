<script setup lang="ts">
import { ROLE } from '~/shared/constants'
definePageMeta({ layout: 'admin' })
const { t } = useI18n()
interface Agent { id: number; name: string; username: string; role: string }
const { items, error, load, create, update, remove } = useCrud<Agent>('/api/agents')
await load()

const editing = ref<Agent | Record<string, never> | null>(null)
const form = reactive({ name: '', username: '', role: ROLE.AGENT as string, password: '' })
function openNew() { Object.assign(form, { name: '', username: '', role: ROLE.AGENT, password: '' }); editing.value = {} }
function openEdit(a: Agent) { Object.assign(form, { name: a.name, username: a.username, role: a.role, password: '' }); editing.value = a }
async function save() {
  const id = (editing.value as Agent)?.id
  const body: Record<string, unknown> = { name: form.name, username: form.username, role: form.role }
  if (form.password) body.password = form.password
  try { id ? await update(id, body) : await create(body); editing.value = null } catch { /* shown */ }
}
const { confirm } = useConfirm()
async function del(a: Agent) {
  if (await confirm({ message: t('admin.crud.confirmDelete', { name: a.name }), confirmLabel: t('admin.crud.delete'), danger: true })) {
    try { await remove(a.id) } catch { /* shown */ }
  }
}
const roleLabel = (r: string) => t(`admin.crud.roles.${r}`)
const roleOptions = computed(() => [
  { value: 'agent', label: t('admin.crud.roles.agent') },
  { value: 'supervisor', label: t('admin.crud.roles.supervisor') },
  { value: 'admin', label: t('admin.crud.roles.admin') }
])
</script>

<template>
  <div class="space-y-6">
    <div class="flex justify-between items-center">
      <h1 class="text-headline-lg text-primary">{{ $t('admin.crud.agentsTitle') }}</h1>
      <button class="bg-primary text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-primary-container" @click="openNew">
        <span class="material-symbols-outlined text-base">add</span> {{ $t('admin.crud.newAgent') }}
      </button>
    </div>
    <p v-if="error" class="text-error font-semibold">{{ error }}</p>

    <div class="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <table class="w-full text-sm">
        <thead><tr class="text-left text-label-lg text-slate-500 border-b border-slate-100 bg-slate-50">
          <th class="p-3">{{ $t('admin.crud.name') }}</th><th class="p-3">{{ $t('admin.crud.username') }}</th><th class="p-3">{{ $t('admin.crud.role') }}</th><th class="p-3"></th>
        </tr></thead>
        <tbody>
          <tr v-for="a in items" :key="a.id" class="border-b border-slate-50 hover:bg-slate-50">
            <td class="p-3 font-semibold">{{ a.name }}</td>
            <td class="p-3 text-slate-500">{{ a.username }}</td>
            <td class="p-3">{{ roleLabel(a.role) }}</td>
            <td class="p-3 text-right whitespace-nowrap">
              <button class="text-primary hover:underline mr-3" @click="openEdit(a)">{{ $t('admin.crud.edit') }}</button>
              <button class="text-error hover:underline" @click="del(a)">{{ $t('admin.crud.delete') }}</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="editing" class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" @click.self="editing = null">
      <div class="bg-white rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4">
        <h3 class="text-headline-md text-primary">{{ (editing as any).id ? $t('admin.crud.edit') : $t('admin.crud.newAgent') }}</h3>
        <label class="flex flex-col text-label-sm text-slate-500 uppercase">{{ $t('admin.crud.name') }}
          <input v-model="form.name" class="mt-1 rounded-lg border border-outline-variant px-3 py-2" />
        </label>
        <label class="flex flex-col text-label-sm text-slate-500 uppercase">{{ $t('admin.crud.username') }}
          <input v-model="form.username" class="mt-1 rounded-lg border border-outline-variant px-3 py-2" />
        </label>
        <div class="flex flex-col text-label-sm text-slate-500 uppercase">
          <span class="mb-1">{{ $t('admin.crud.role') }}</span>
          <SelectMenu v-model="form.role" :options="roleOptions" />
        </div>
        <label class="flex flex-col text-label-sm text-slate-500 uppercase">
          {{ $t('admin.crud.password') }} <span class="normal-case text-[10px]">({{ (editing as any).id ? $t('admin.crud.passwordEditHint') : $t('admin.crud.passwordNewHint') }})</span>
          <input v-model="form.password" type="password" class="mt-1 rounded-lg border border-outline-variant px-3 py-2" />
        </label>
        <div class="flex justify-end gap-3 pt-2">
          <button class="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg" @click="editing = null">{{ $t('common.cancel') }}</button>
          <button class="px-4 py-2 bg-primary text-white rounded-lg font-bold hover:bg-primary-container" @click="save">{{ $t('common.save') }}</button>
        </div>
      </div>
    </div>
  </div>
</template>
