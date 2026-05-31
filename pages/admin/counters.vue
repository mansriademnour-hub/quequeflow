<script setup lang="ts">
import { COUNTER_STATUS } from '~/shared/constants'
definePageMeta({ layout: 'admin' })
const { t } = useI18n()
const { loc } = useLocalized()
const statusLabel = (s: string) => t(`supervisor.status.${s}`)
interface Counter { id: number; label: string; status: string; serviceId: number | null; service?: { name: string } | null; agent?: { name: string } | null }
const { items, error, load, create, update, remove } = useCrud<Counter>('/api/counters')
const { data: services } = await useFetch<{ id: number; name: string; nameEn: string | null; nameAr: string | null }[]>('/api/services')
const { data: agents } = await useFetch<{ id: number; name: string }[]>('/api/agents')
await load()

const statusOptions = computed(() => Object.values(COUNTER_STATUS).map((s) => ({ value: s, label: statusLabel(s) })))
const serviceOptions = computed(() => [
  { value: '', label: t('admin.crud.none') },
  ...(services.value ?? []).map((s) => ({ value: String(s.id), label: loc(s) }))
])
const agentOptions = computed(() => [
  { value: '', label: t('supervisor.free') },
  ...(agents.value ?? []).map((a) => ({ value: String(a.id), label: a.name }))
])

const editing = ref<Counter | Record<string, never> | null>(null)
const form = reactive({ label: '', status: 'closed', serviceId: '', agentId: '' })
function openNew() { Object.assign(form, { label: '', status: 'closed', serviceId: '', agentId: '' }); editing.value = {} }
function openEdit(c: Counter) { Object.assign(form, { label: c.label, status: c.status, serviceId: c.serviceId ? String(c.serviceId) : '', agentId: (c as any).agentId ? String((c as any).agentId) : '' }); editing.value = c }
async function save() {
  const id = (editing.value as Counter)?.id
  const body = { label: form.label, status: form.status, serviceId: form.serviceId || null, agentId: form.agentId || null }
  try { id ? await update(id, body) : await create(body); editing.value = null } catch { /* shown */ }
}
const { confirm } = useConfirm()
async function del(c: Counter) {
  if (await confirm({ message: t('admin.crud.confirmDelete', { name: t('admin.counterLabel', { label: c.label }) }), confirmLabel: t('admin.crud.delete'), danger: true })) {
    try { await remove(c.id) } catch { /* shown */ }
  }
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex justify-between items-center">
      <h1 class="text-headline-lg text-primary">{{ $t('admin.crud.countersTitle') }}</h1>
      <button class="bg-primary text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-primary-container" @click="openNew">
        <span class="material-symbols-outlined text-base">add</span> {{ $t('admin.crud.newCounter') }}
      </button>
    </div>
    <p v-if="error" class="text-error font-semibold">{{ error }}</p>

    <div class="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <table class="w-full text-sm">
        <thead><tr class="text-left text-label-lg text-slate-500 border-b border-slate-100 bg-slate-50">
          <th class="p-3">{{ $t('admin.counter') }}</th><th class="p-3">{{ $t('admin.crud.status') }}</th><th class="p-3">{{ $t('admin.service') }}</th><th class="p-3">{{ $t('admin.crud.assignedAgent') }}</th><th class="p-3"></th>
        </tr></thead>
        <tbody>
          <tr v-for="c in items" :key="c.id" class="border-b border-slate-50 hover:bg-slate-50">
            <td class="p-3 font-bold text-primary">{{ c.label }}</td>
            <td class="p-3">{{ statusLabel(c.status) }}</td>
            <td class="p-3">{{ c.service?.name ?? '—' }}</td>
            <td class="p-3">{{ c.agent?.name ?? '—' }}</td>
            <td class="p-3 text-right whitespace-nowrap">
              <button class="text-primary hover:underline mr-3" @click="openEdit(c)">{{ $t('admin.crud.edit') }}</button>
              <button class="text-error hover:underline" @click="del(c)">{{ $t('admin.crud.delete') }}</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="editing" class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" @click.self="editing = null">
      <div class="bg-white rounded-xl shadow-2xl w-full max-w-md p-6 space-y-4">
        <h3 class="text-headline-md text-primary">{{ (editing as any).id ? $t('admin.crud.edit') : $t('admin.crud.newCounter') }}</h3>
        <label class="flex flex-col text-label-sm text-slate-500 uppercase">{{ $t('admin.crud.label') }}
          <input v-model="form.label" placeholder="07" class="mt-1 rounded-lg border border-outline-variant px-3 py-2" />
        </label>
        <div class="flex flex-col text-label-sm text-slate-500 uppercase">
          <span class="mb-1">{{ $t('admin.crud.status') }}</span>
          <SelectMenu v-model="form.status" :options="statusOptions" />
        </div>
        <div class="flex flex-col text-label-sm text-slate-500 uppercase">
          <span class="mb-1">{{ $t('admin.service') }}</span>
          <SelectMenu v-model="form.serviceId" :options="serviceOptions" />
        </div>
        <div class="flex flex-col text-label-sm text-slate-500 uppercase">
          <span class="mb-1">{{ $t('admin.crud.assignedAgent') }}</span>
          <SelectMenu v-model="form.agentId" :options="agentOptions" />
        </div>
        <div class="flex justify-end gap-3 pt-2">
          <button class="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg" @click="editing = null">{{ $t('common.cancel') }}</button>
          <button class="px-4 py-2 bg-primary text-white rounded-lg font-bold hover:bg-primary-container" @click="save">{{ $t('common.save') }}</button>
        </div>
      </div>
    </div>
  </div>
</template>
