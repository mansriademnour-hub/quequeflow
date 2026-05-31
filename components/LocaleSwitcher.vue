<script setup lang="ts">
// Language switcher — used in screen headers and wired to the kiosk translate
// button. Switches locale in place (no_prefix strategy) and persists via cookie.
interface LocaleObj { code: string; name: string; dir?: string }
const props = defineProps<{ dark?: boolean }>()
const { locale, locales, setLocale } = useI18n()

const open = ref(false)
const list = computed(() => locales.value as unknown as LocaleObj[])

function pick(code: string) {
  setLocale(code as 'fr' | 'en' | 'ar')
  open.value = false
}

// Close on outside click.
const root = ref<HTMLElement | null>(null)
function onDocClick(e: MouseEvent) {
  if (root.value && !root.value.contains(e.target as Node)) open.value = false
}
onMounted(() => document.addEventListener('click', onDocClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocClick))
</script>

<template>
  <div ref="root" class="relative">
    <button
      class="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition-colors"
      :class="dark ? 'text-blue-100 hover:bg-white/10 border border-white/10' : 'text-slate-600 hover:bg-slate-100'"
      :title="$t('common.language')"
      @click="open = !open"
    >
      <span class="material-symbols-outlined text-xl">translate</span>
      <span class="text-sm font-bold uppercase">{{ locale }}</span>
    </button>
    <div
      v-if="open"
      class="absolute end-0 mt-2 w-40 bg-white rounded-xl shadow-2xl border border-slate-200 z-[60] overflow-hidden"
    >
      <button
        v-for="l in list"
        :key="l.code"
        class="w-full text-start px-4 py-2.5 text-sm hover:bg-slate-50 flex items-center justify-between"
        :class="l.code === locale ? 'text-primary font-bold' : 'text-slate-700'"
        @click="pick(l.code)"
      >
        {{ l.name }}
        <span v-if="l.code === locale" class="material-symbols-outlined text-base">check</span>
      </button>
    </div>
  </div>
</template>
