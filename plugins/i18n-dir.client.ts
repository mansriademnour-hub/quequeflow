// Keep <html lang/dir> in sync with the active locale (RTL for Arabic).
// Client-only. Uses @nuxtjs/i18n's runtime ($i18n) + lifecycle hooks rather than
// useI18n() — useI18n() may only be called inside a setup() function, and calling
// it at the top of a plugin throws "Must be called at the top of a setup function"
// and crashes app initialisation.
export default defineNuxtPlugin((nuxtApp) => {
  const setDir = (code: string) => {
    const i18n = nuxtApp.$i18n as { locales?: { value?: { code: string; dir?: string }[] } } | undefined
    const list = (i18n?.locales?.value ?? []) as { code: string; dir?: string }[]
    const active = list.find((l) => l.code === code)
    document.documentElement.lang = code
    document.documentElement.dir = active?.dir === 'rtl' ? 'rtl' : 'ltr'
  }

  // Initial pass once the app + i18n are mounted.
  nuxtApp.hook('app:mounted', () => {
    const cur = unref((nuxtApp.$i18n as { locale?: unknown } | undefined)?.locale) as string | undefined
    if (cur) setDir(cur)
  })

  // Re-apply on every language switch (official @nuxtjs/i18n hook).
  nuxtApp.hook('i18n:localeSwitched', ({ newLocale }: { newLocale: string }) => setDir(newLocale))
})
