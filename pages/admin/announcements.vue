<script setup lang="ts">
definePageMeta({ layout: 'admin' })
const { t } = useI18n()
const { loc } = useLocalized()
interface Announcement { id: number; message: string; messageEn: string | null; messageAr: string | null; active: boolean; createdAt: string }
const { items, error, load, create, update, remove } = useCrud<Announcement>('/api/announcements', '/api/announcements?all=1')
await load()

const editing = ref<Announcement | Record<string, never> | null>(null)
const blank = { message: '', messageEn: '', messageAr: '', active: true }
const form = reactive({ ...blank })
const formError = ref('')
function openNew() { Object.assign(form, blank); formError.value = ''; editing.value = {} }
function openEdit(a: Announcement) {
  Object.assign(form, { message: a.message, messageEn: a.messageEn ?? '', messageAr: a.messageAr ?? '', active: a.active })
  formError.value = ''
  editing.value = a
}
async function save() {
  if (['message', 'messageEn', 'messageAr'].some((f) => !String((form as Record<string, unknown>)[f] ?? '').trim())) {
    formError.value = t('admin.crud.langRequired'); return
  }
  const id = (editing.value as Announcement)?.id
  try { id ? await update(id, { ...form }) : await create({ ...form }); editing.value = null } catch { /* shown */ }
}
const { confirm } = useConfirm()
async function del(a: Announcement) {
  if (await confirm({ message: t('admin.crud.confirmDelete', { name: loc(a, 'message') }), confirmLabel: t('admin.crud.delete'), danger: true })) {
    try { await remove(a.id) } catch { /* shown */ }
  }
}
async function toggle(a: Announcement) { try { await update(a.id, { active: !a.active }) } catch { /* shown */ } }
</script>

<template>
  <div class="space-y-6">
    <div class="flex justify-between items-center">
      <h1 class="text-headline-lg text-primary">{{ $t('admin.crud.announcementsTitle') }}</h1>
      <button class="bg-primary text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-primary-container" @click="openNew">
        <span class="material-symbols-outlined text-base">add</span> {{ $t('admin.crud.newAnnouncement') }}
      </button>
    </div>
    <p class="text-on-surface-variant text-sm">{{ $t('admin.crud.announcementsHint') }}</p>
    <p v-if="error" class="text-error font-semibold">{{ error }}</p>

    <div class="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <table class="w-full text-sm">
        <thead><tr class="text-left text-label-lg text-slate-500 border-b border-slate-100 bg-slate-50">
          <th class="p-3">{{ $t('admin.crud.message') }}</th><th class="p-3">{{ $t('admin.crud.active') }}</th><th class="p-3"></th>
        </tr></thead>
        <tbody>
          <tr v-for="a in items" :key="a.id" class="border-b border-slate-50 hover:bg-slate-50">
            <td class="p-3">{{ loc(a, 'message') }}</td>
            <td class="p-3">
              <button class="px-2 py-1 rounded text-xs font-bold uppercase"
                :class="a.active ? 'bg-success-container text-on-success-container' : 'bg-slate-100 text-slate-500'"
                @click="toggle(a)">{{ a.active ? $t('admin.crud.active') : $t('admin.crud.inactive') }}</button>
            </td>
            <td class="p-3 text-right whitespace-nowrap">
              <button class="text-primary hover:underline mr-3" @click="openEdit(a)">{{ $t('admin.crud.edit') }}</button>
              <button class="text-error hover:underline" @click="del(a)">{{ $t('admin.crud.delete') }}</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="editing" class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" @click.self="editing = null">
      <div class="bg-white rounded-xl shadow-2xl w-full max-w-lg p-6 space-y-4">
        <h3 class="text-headline-md text-primary">{{ (editing as any).id ? $t('admin.crud.edit') : $t('admin.crud.newAnnouncement') }}</h3>
        <label class="flex flex-col text-label-sm text-slate-500 uppercase">{{ $t('admin.crud.messageFr') }}
          <textarea v-model="form.message" rows="2" class="mt-1 rounded-lg border border-outline-variant px-3 py-2"></textarea>
        </label>
        <label class="flex flex-col text-label-sm text-slate-500 uppercase">{{ $t('admin.crud.messageEn') }}
          <textarea v-model="form.messageEn" rows="2" dir="ltr" class="mt-1 rounded-lg border border-outline-variant px-3 py-2"></textarea>
        </label>
        <label class="flex flex-col text-label-sm text-slate-500 uppercase">{{ $t('admin.crud.messageAr') }}
          <textarea v-model="form.messageAr" rows="2" dir="rtl" class="mt-1 rounded-lg border border-outline-variant px-3 py-2"></textarea>
        </label>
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
