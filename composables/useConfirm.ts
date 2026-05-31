// Promise-based confirmation dialog — a themed replacement for the native window.confirm().
// A single <ConfirmDialog /> host (mounted in app.vue) reads this shared state; any screen
// calls `await confirm({ message })` and gets back true/false.
//
//   const { confirm } = useConfirm()
//   if (await confirm({ message: t('admin.crud.confirmDelete', { name }), danger: true })) { ... }
import { reactive } from 'vue'

export interface ConfirmOptions {
  message: string
  title?: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean // red confirm button + warning styling (e.g. deletions)
}

interface ConfirmState extends Required<Omit<ConfirmOptions, 'title' | 'confirmLabel' | 'cancelLabel'>> {
  open: boolean
  title: string
  confirmLabel: string
  cancelLabel: string
  resolve: ((value: boolean) => void) | null
}

// Module-level singleton — one dialog shared across the whole app.
const state = reactive<ConfirmState>({
  open: false,
  message: '',
  title: '',
  confirmLabel: '',
  cancelLabel: '',
  danger: false,
  resolve: null
})

export function useConfirm() {
  function confirm(options: ConfirmOptions): Promise<boolean> {
    return new Promise((resolve) => {
      state.message = options.message
      state.title = options.title ?? ''
      state.confirmLabel = options.confirmLabel ?? ''
      state.cancelLabel = options.cancelLabel ?? ''
      state.danger = options.danger ?? false
      state.open = true
      state.resolve = resolve
    })
  }

  // Called by the host dialog when the user answers.
  function settle(value: boolean) {
    if (!state.open) return
    state.open = false
    state.resolve?.(value)
    state.resolve = null
  }

  return { confirm, settle, state }
}
