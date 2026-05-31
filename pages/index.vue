<script setup lang="ts">
// QueueFlow landing — entry point linking to the 5 modules.
// Cards become live <NuxtLink>s as each phase ships its page.
interface ModuleCard {
  icon: string
  key: string
  route: string
  phase: number
  ready: boolean
}

const modules: ModuleCard[] = [
  { icon: 'touch_app', key: 'kiosk', route: '/kiosk', phase: 2, ready: true },
  { icon: 'tv', key: 'display', route: '/display', phase: 4, ready: true },
  { icon: 'support_agent', key: 'agent', route: '/agent', phase: 3, ready: true },
  { icon: 'monitoring', key: 'supervisor', route: '/supervisor', phase: 5, ready: true },
  { icon: 'admin_panel_settings', key: 'admin', route: '/admin', phase: 6, ready: true }
]

// Resolve NuxtLink once in setup (correct usage; avoids per-render resolve warnings).
const NuxtLinkComp = resolveComponent('NuxtLink')
</script>

<template>
  <div class="min-h-screen bg-surface text-on-surface">
    <!-- Header -->
    <header class="bg-primary text-on-primary">
      <div class="mx-auto max-w-6xl px-6 py-8 flex items-center gap-4">
        <span class="material-symbols-outlined text-4xl">account_balance</span>
        <div class="flex-grow">
          <h1 class="text-headline-lg font-bold leading-tight">QueueFlow</h1>
          <p class="text-on-primary-container text-body-md">
            {{ $t('landing.tagline') }}
          </p>
        </div>
        <LocaleSwitcher dark />
      </div>
    </header>

    <!-- Module grid -->
    <main class="mx-auto max-w-6xl px-6 py-12">
      <h2 class="text-headline-md font-semibold mb-2">{{ $t('landing.modulesTitle') }}</h2>
      <p class="text-on-surface-variant mb-8 text-body-md">
        {{ $t('landing.modulesIntro') }}
      </p>

      <div class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <component
          :is="module.ready ? NuxtLinkComp : 'div'"
          v-for="module in modules"
          :key="module.route"
          :to="module.ready ? module.route : undefined"
          class="group rounded-xl border border-outline-variant bg-surface-container-lowest p-6 transition"
          :class="module.ready
            ? 'hover:border-primary hover:shadow-md cursor-pointer'
            : 'opacity-80 cursor-default'"
        >
          <div class="flex items-start justify-between">
            <div
              class="flex h-14 w-14 items-center justify-center rounded-lg bg-surface-container-high text-primary"
            >
              <span class="material-symbols-outlined text-3xl">{{ module.icon }}</span>
            </div>
            <span
              class="rounded-full px-3 py-1 text-label-sm font-semibold"
              :class="module.ready
                ? 'bg-success-container text-on-success-container'
                : 'bg-surface-container-high text-on-surface-variant'"
            >
              {{ module.ready ? $t('landing.available') : $t('landing.phase', { n: module.phase }) }}
            </span>
          </div>
          <h3 class="mt-4 text-headline-md font-semibold">{{ $t(`landing.modules.${module.key}.title`) }}</h3>
          <p class="mt-1 text-on-surface-variant text-body-md">{{ $t(`landing.modules.${module.key}.subtitle`) }}</p>
        </component>
      </div>

      <p class="mt-10 text-on-surface-variant text-label-lg">
        {{ $t('landing.foundationNote') }}
      </p>
    </main>
  </div>
</template>
