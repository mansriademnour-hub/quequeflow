<script setup lang="ts">
// Material Symbols icon picker (v-model = symbol name). The font is loaded
// globally, so any valid symbol renders. Curated grid for public-service
// contexts + a search filter + a free-text fallback for any other symbol.
const props = defineProps<{ modelValue: string | null }>()
const emit = defineEmits<{ 'update:modelValue': [string] }>()

const ICONS = [
  'how_to_reg', 'badge', 'travel_explore', 'public', 'home', 'volunteer_activism',
  'description', 'gavel', 'family_restroom', 'child_care', 'elderly', 'accessible',
  'payments', 'receipt_long', 'real_estate_agent', 'apartment', 'location_city', 'account_balance',
  'directions_car', 'local_hospital', 'school', 'work', 'contact_page', 'fingerprint',
  'card_membership', 'assignment', 'event', 'support_agent', 'flag', 'language',
  'health_and_safety', 'savings', 'diversity_3', 'groups', 'person', 'folder_shared',
  'mail', 'call', 'handshake', 'verified_user', 'document_scanner', 'pregnant_woman',
  'vaccines', 'local_police', 'emergency', 'store', 'directions_bus', 'eco'
]

const search = ref('')
const filtered = computed(() => {
  const q = search.value.trim().toLowerCase().replace(/\s+/g, '_')
  return q ? ICONS.filter((i) => i.includes(q)) : ICONS
})
function pick(name: string) {
  emit('update:modelValue', name)
}
</script>

<template>
  <div>
    <!-- Preview + free-text (any Material Symbol name) -->
    <div class="flex items-center gap-3 mb-2">
      <span class="h-11 w-11 shrink-0 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center">
        <span class="material-symbols-outlined">{{ modelValue || 'category' }}</span>
      </span>
      <input
        :value="modelValue ?? ''"
        placeholder="how_to_reg"
        class="flex-grow rounded-lg border border-outline-variant px-3 py-2 text-sm"
        @input="pick(($event.target as HTMLInputElement).value.trim())"
      />
    </div>

    <!-- Search + curated grid -->
    <input
      v-model="search"
      :placeholder="$t('admin.crud.iconSearch')"
      class="w-full rounded-lg border border-outline-variant px-3 py-2 text-sm mb-2"
    />
    <div class="grid grid-cols-8 gap-1 max-h-40 overflow-y-auto rounded-lg border border-slate-100 p-2 bg-slate-50">
      <button
        v-for="ic in filtered"
        :key="ic"
        type="button"
        :title="ic"
        class="h-9 w-9 flex items-center justify-center rounded-lg transition-colors"
        :class="ic === modelValue ? 'bg-primary text-white' : 'text-slate-600 hover:bg-slate-200'"
        @click="pick(ic)"
      >
        <span class="material-symbols-outlined text-[20px]">{{ ic }}</span>
      </button>
      <p v-if="!filtered.length" class="col-span-8 text-center text-xs text-slate-400 py-3">
        {{ $t('admin.crud.iconNone') }}
      </p>
    </div>
  </div>
</template>
