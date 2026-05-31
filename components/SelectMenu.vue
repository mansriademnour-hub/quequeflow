<script setup lang="ts">
// Reusable branded dropdown (replaces native <select>). v-model + an options array.
//   <SelectMenu v-model="form.serviceId" :options="[{value:'1',label:'État Civil'}]" :placeholder="…" />
// `dark` switches to the translucent style used on the agent's dark header.
export interface SelectOption {
  value: string | number
  label: string
  disabled?: boolean
}
const props = withDefaults(
  defineProps<{
    modelValue: string | number | null | undefined
    options: SelectOption[]
    placeholder?: string
    dark?: boolean
    ariaLabel?: string
  }>(),
  { placeholder: '', dark: false, ariaLabel: '' }
)
const emit = defineEmits<{ 'update:modelValue': [value: string | number] }>()

const open = ref(false)
const root = ref<HTMLElement | null>(null)
const active = ref(-1) // keyboard-highlighted index

const selected = computed(() => props.options.find((o) => o.value === props.modelValue) ?? null)
const buttonLabel = computed(() => selected.value?.label || props.placeholder)

function toggle() {
  open.value = !open.value
  if (open.value) active.value = props.options.findIndex((o) => o.value === props.modelValue)
}
function choose(opt: SelectOption) {
  if (opt.disabled) return
  emit('update:modelValue', opt.value)
  open.value = false
}
function close() {
  open.value = false
}

function onKeydown(e: KeyboardEvent) {
  if (!open.value) {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
      e.preventDefault()
      toggle()
    }
    return
  }
  if (e.key === 'Escape') {
    close()
  } else if (e.key === 'ArrowDown') {
    e.preventDefault()
    active.value = Math.min(active.value + 1, props.options.length - 1)
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    active.value = Math.max(active.value - 1, 0)
  } else if (e.key === 'Enter') {
    e.preventDefault()
    const opt = props.options[active.value]
    if (opt) choose(opt)
  }
}

function onDocClick(e: MouseEvent) {
  if (root.value && !root.value.contains(e.target as Node)) close()
}
onMounted(() => document.addEventListener('mousedown', onDocClick))
onBeforeUnmount(() => document.removeEventListener('mousedown', onDocClick))
</script>

<template>
  <div ref="root" class="relative">
    <button
      type="button"
      :aria-label="ariaLabel || undefined"
      :aria-expanded="open"
      class="w-full flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors"
      :class="dark
        ? 'bg-white/10 border-white/20 text-white hover:bg-white/20'
        : 'bg-white border-outline-variant text-on-surface hover:border-primary'"
      @click="toggle"
      @keydown="onKeydown"
    >
      <span class="truncate" :class="{ 'opacity-60': !selected }">{{ buttonLabel }}</span>
      <span
        class="material-symbols-outlined text-lg shrink-0 transition-transform"
        :class="[open ? 'rotate-180' : '', dark ? 'text-blue-200' : 'text-slate-400']"
      >expand_more</span>
    </button>

    <Transition name="select-pop">
      <ul
        v-if="open"
        role="listbox"
        class="absolute z-30 mt-1 w-full max-h-60 overflow-auto rounded-lg border shadow-xl py-1"
        :class="dark
          ? 'bg-slate-800 border-white/15 text-white'
          : 'bg-white border-outline-variant text-on-surface'"
      >
        <li v-if="!options.length" class="px-3 py-2 text-sm opacity-60">—</li>
        <li
          v-for="(opt, i) in options"
          :key="String(opt.value)"
          role="option"
          :aria-selected="opt.value === modelValue"
          class="flex items-center justify-between gap-2 px-3 py-2 text-sm cursor-pointer"
          :class="[
            opt.disabled ? 'opacity-40 cursor-not-allowed' : '',
            i === active && !opt.disabled ? (dark ? 'bg-white/10' : 'bg-slate-100') : '',
            opt.value === modelValue ? 'font-semibold ' + (dark ? 'text-blue-200' : 'text-primary') : ''
          ]"
          @mouseenter="active = i"
          @click="choose(opt)"
        >
          <span class="truncate">{{ opt.label }}</span>
          <span v-if="opt.value === modelValue" class="material-symbols-outlined text-base shrink-0">check</span>
        </li>
      </ul>
    </Transition>
  </div>
</template>

<style scoped>
.select-pop-enter-active,
.select-pop-leave-active {
  transition: opacity 0.12s ease, transform 0.12s ease;
}
.select-pop-enter-from,
.select-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
