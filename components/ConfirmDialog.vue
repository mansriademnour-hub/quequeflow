<script setup lang="ts">
// App-wide confirmation modal host. Mounted once in app.vue; driven by useConfirm().
// Replaces native window.confirm() with a themed, i18n'd, keyboard-friendly dialog.
const { t } = useI18n()
const { state, settle } = useConfirm()

function onKey(e: KeyboardEvent) {
  if (!state.open) return
  if (e.key === 'Escape') settle(false)
  else if (e.key === 'Enter') settle(true)
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <Transition name="confirm-fade">
      <div
        v-if="state.open"
        class="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4"
        @click.self="settle(false)"
      >
        <div
          class="bg-white rounded-xl shadow-2xl w-full max-w-sm p-6 space-y-4"
          role="alertdialog"
          aria-modal="true"
        >
          <div class="flex items-start gap-3">
            <span
              class="material-symbols-outlined text-2xl shrink-0"
              :class="state.danger ? 'text-error' : 'text-primary'"
            >
              {{ state.danger ? 'warning' : 'help' }}
            </span>
            <div class="space-y-1">
              <h3 class="text-headline-md text-primary leading-tight">
                {{ state.title || t('common.confirmTitle') }}
              </h3>
              <p class="text-body-md text-on-surface-variant">{{ state.message }}</p>
            </div>
          </div>
          <div class="flex justify-end gap-3 pt-1">
            <button
              class="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
              @click="settle(false)"
            >
              {{ state.cancelLabel || t('common.cancel') }}
            </button>
            <button
              class="px-4 py-2 rounded-lg font-bold text-white"
              :class="state.danger ? 'bg-error hover:bg-error/90' : 'bg-primary hover:bg-primary-container'"
              @click="settle(true)"
            >
              {{ state.confirmLabel || t('common.confirm') }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.confirm-fade-enter-active,
.confirm-fade-leave-active {
  transition: opacity 0.15s ease;
}
.confirm-fade-enter-from,
.confirm-fade-leave-to {
  opacity: 0;
}
</style>
