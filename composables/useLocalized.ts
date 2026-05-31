// Resolves a DB content field to the active UI locale. Service names/descriptions
// and announcement messages are stored as FR-canonical (`name`/`description`/`message`)
// plus optional `${field}En` / `${field}Ar` columns. This picks the right one for the
// current locale and falls back to the FR canonical when a translation is missing.
//
// Reactive on the i18n locale, so switching language re-renders instantly (no refetch):
//   const { loc } = useLocalized()
//   {{ loc(service) }}                  // name in the active locale
//   {{ loc(service, 'description') }}   // description in the active locale
//   {{ loc(announcement, 'message') }}
export function useLocalized() {
  const { locale } = useI18n()

  // `obj` is any record carrying `field`, `${field}En`, `${field}Ar` (loose by design —
  // call sites pass differently-shaped service/ticket/announcement objects).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  function loc(obj: any, field = 'name'): string {
    if (!obj) return ''
    const base = (obj[field] as string) ?? ''
    if (locale.value === 'en') return (obj[`${field}En`] as string) || base
    if (locale.value === 'ar') return (obj[`${field}Ar`] as string) || base
    return base
  }

  return { loc }
}
