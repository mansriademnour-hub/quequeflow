#!/usr/bin/env node
// i18n key-parity checker — the Phase-1 gate.
// Walks every locale JSON, builds the UNION of all leaf key-paths, and reports
// per-locale which keys are MISSING and which are EMPTY ("" / whitespace).
// Exit 0 only when every locale has every key (non-empty). Run: node scripts/i18n-check.mjs
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const LOCALES_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'i18n', 'locales')

/** flatten nested object → { 'a.b.c': value } for leaf (non-object) values */
function flatten(obj, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object' && !Array.isArray(v)) flatten(v, path, out)
    else out[path] = v
  }
  return out
}

const files = readdirSync(LOCALES_DIR).filter((f) => f.endsWith('.json')).sort()
const flat = {}
for (const f of files) {
  const locale = f.replace('.json', '')
  flat[locale] = flatten(JSON.parse(readFileSync(join(LOCALES_DIR, f), 'utf8')))
}

const locales = Object.keys(flat)
const union = new Set()
for (const loc of locales) for (const key of Object.keys(flat[loc])) union.add(key)
const allKeys = [...union].sort()

let failed = false
console.log(`\n  i18n parity — ${locales.length} locales, ${allKeys.length} unique leaf keys\n`)
for (const loc of locales) {
  const missing = allKeys.filter((k) => !(k in flat[loc]))
  const empty = allKeys.filter(
    (k) => k in flat[loc] && typeof flat[loc][k] === 'string' && flat[loc][k].trim() === ''
  )
  const count = Object.keys(flat[loc]).length
  const ok = missing.length === 0 && empty.length === 0
  if (!ok) failed = true
  console.log(`  ${ok ? '✅' : '❌'} ${loc}: ${count}/${allKeys.length} keys` +
    (missing.length ? ` — ${missing.length} MISSING` : '') +
    (empty.length ? ` — ${empty.length} EMPTY` : ''))
  if (missing.length) {
    console.log(`     missing:`)
    for (const k of missing) console.log(`       - ${k}`)
  }
  if (empty.length) {
    console.log(`     empty:`)
    for (const k of empty) console.log(`       - ${k}`)
  }
}
console.log(failed ? '\n  ❌ PARITY FAIL\n' : '\n  ✅ PARITY GREEN — all locales complete\n')
process.exit(failed ? 1 : 0)
