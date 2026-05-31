<script setup lang="ts">
definePageMeta({ layout: 'admin' })
const { t } = useI18n()
const { loc } = useLocalized()
interface Service {
  id: number; code: string
  name: string; nameEn: string | null; nameAr: string | null
  description: string | null; descriptionEn: string | null; descriptionAr: string | null
  icon: string | null; estDurationMin: number; active: boolean
}
const { items, error, load, create, update, remove } = useCrud<Service>('/api/services', '/api/services?all=1')
await load()

const editing = ref<Service | Record<string, never> | null>(null)
const blank = { code: '', name: '', nameEn: '', nameAr: '', description: '', descriptionEn: '', descriptionAr: '', icon: '', estDurationMin: 10, active: true }
const form = reactive({ ...blank })
const formError = ref('')
function openNew() { Object.assign(form, blank); formError.value = ''; editing.value = {} }
function openEdit(s: Service) {
  Object.assign(form, {
    code: s.code,
    name: s.name, nameEn: s.nameEn ?? '', nameAr: s.nameAr ?? '',
    description: s.description ?? '', descriptionEn: s.descriptionEn ?? '', descriptionAr: s.descriptionAr ?? '',
    icon: s.icon ?? '', estDurationMin: s.estDurationMin, active: s.active
  })
  formError.value = ''
  editing.value = s
}
// FR + EN + AR are all required for both name and description.
const requiredFields = ['name', 'nameEn', 'nameAr', 'description', 'descriptionEn', 'descriptionAr'] as const
async function save() {
  if (requiredFields.some((f) => !String(form[f] ?? '').trim())) { formError.value = t('admin.crud.langRequired'); return }
  const id = (editing.value as Service)?.id
  try { id ? await update(id, { ...form }) : await create({ ...form }); editing.value = null } catch { /* error shown */ }
}
const { confirm } = useConfirm()
async function del(s: Service) {
  if (await confirm({ message: t('admin.crud.confirmDelete', { name: loc(s) }), confirmLabel: t('admin.crud.delete'), danger: true })) {
    try { await remove(s.id) } catch { /* shown */ }
  }
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex justify-between items-center">
      <h1 class="text-headline-lg text-primary">{{ $t('admin.crud.servicesTitle') }}</h1>
      <button class="bg-primary text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-primary-container" @click="openNew">
        <span class="material-symbols-outlined text-base">add</span> {{ $t('admin.crud.newService') }}
      </button>
    </div>
    <p v-if="error" class="text-error font-semibold">{{ error }}</p>

    <div class="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <table class="w-full text-sm">
        <thead><tr class="text-left text-label-lg text-slate-500 border-b border-slate-100 bg-slate-50">
          <th class="p-3">{{ $t('admin.crud.code') }}</th><th class="p-3">{{ $t('admin.crud.name') }}</th><th class="p-3">{{ $t('admin.crud.description') }}</th><th class="p-3">{{ $t('admin.thDuration') }}</th><th class="p-3">{{ $t('admin.crud.active') }}</th><th class="p-3"></th>
        </tr></thead>
        <tbody>
          <tr v-for="s in items" :key="s.id" class="border-b border-slate-50 hover:bg-slate-50">
            <td class="p-3 font-bold text-primary">{{ s.code }}</td>
            <td class="p-3 font-semibold">{{ loc(s) }}</td>
            <td class="p-3 text-slate-500">{{ loc(s, 'description') }}</td>
            <td class="p-3">{{ s.estDurationMin }} {{ $t('common.min') }}</td>
            <td class="p-3">{{ s.active ? '✓' : '—' }}</td>
            <td class="p-3 text-right whitespace-nowrap">
              <button class="text-primary hover:underline mr-3" @click="openEdit(s)">{{ $t('admin.crud.edit') }}</button>
              <button class="text-error hover:underline" @click="del(s)">{{ $t('admin.crud.delete') }}</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="editing" class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" @click.self="editing = null">
      <div class="bg-white rounded-xl shadow-2xl w-full max-w-2xl p-6 space-y-4">
        <h3 class="text-headline-md text-primary">{{ (editing as any).id ? $t('admin.crud.edit') : $t('admin.crud.newService') }}</h3>
        <div class="grid grid-cols-2 gap-3">
          <label class="flex flex-col text-label-sm text-slate-500 uppercase">{{ $t('admin.crud.code') }}
            <input v-model="form.code" maxlength="2" class="mt-1 rounded-lg border border-outline-variant px-3 py-2 uppercase" />
          </label>
          <label class="flex flex-col text-label-sm text-slate-500 uppercase">{{ $t('admin.crud.estDuration') }}
            <input v-model.number="form.estDurationMin" type="number" min="1" class="mt-1 rounded-lg border border-outline-variant px-3 py-2" />
          </label>
        </div>
        <div class="grid grid-cols-3 gap-2">
          <label class="flex flex-col text-label-sm text-slate-500 uppercase">{{ $t('admin.crud.nameFr') }}
            <input v-model="form.name" class="mt-1 rounded-lg border border-outline-variant px-3 py-2" />
          </label>
          <label class="flex flex-col text-label-sm text-slate-500 uppercase">{{ $t('admin.crud.nameEn') }}
            <input v-model="form.nameEn" dir="ltr" class="mt-1 rounded-lg border border-outline-variant px-3 py-2" />
          </label>
          <label class="flex flex-col text-label-sm text-slate-500 uppercase">{{ $t('admin.crud.nameAr') }}
            <input v-model="form.nameAr" dir="rtl" class="mt-1 rounded-lg border border-outline-variant px-3 py-2" />
          </label>
        </div>
        <div class="grid grid-cols-3 gap-2">
          <label class="flex flex-col text-label-sm text-slate-500 uppercase">{{ $t('admin.crud.descriptionFr') }}
            <input v-model="form.description" class="mt-1 rounded-lg border border-outline-variant px-3 py-2" />
          </label>
          <label class="flex flex-col text-label-sm text-slate-500 uppercase">{{ $t('admin.crud.descriptionEn') }}
            <input v-model="form.descriptionEn" dir="ltr" class="mt-1 rounded-lg border border-outline-variant px-3 py-2" />
          </label>
          <label class="flex flex-col text-label-sm text-slate-500 uppercase">{{ $t('admin.crud.descriptionAr') }}
            <input v-model="form.descriptionAr" dir="rtl" class="mt-1 rounded-lg border border-outline-variant px-3 py-2" />
          </label>
        </div>
        <div class="flex flex-col text-label-sm text-slate-500 uppercase">
          <span class="mb-1">{{ $t('admin.crud.icon') }}</span>
          <IconPicker v-model="form.icon" />
        </div>
        <label class="flex items-center gap-2"><input v-model="form.active" type="checkbox" class="w-4 h-4" /> <span class="text-sm">{{ $t('admin.crud.active') }}</span></label>
        <p v-if="formError" class="text-error text-sm font-semibold">{{ formError }}</p>
        <div class="flex justify-end gap-3 pt-2">
          <button class="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg" @click="editing = null">{{ $t('common.cancel') }}</button>
          <button class="px-4 py-2 bg-primary text-white rounded-lg font-bold hover:bg-primary-container" @click="save">{{ $t('common.save') }}</button>
        </div>
      </div>
    </div>
  </div>
</template>
