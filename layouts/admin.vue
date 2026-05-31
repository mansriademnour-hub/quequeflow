<script setup lang="ts">
// Shared admin shell: sidebar + top bar. Used by /admin/* pages.
// The statistics page (/admin) is visible to admin + supervisor; the CRUD pages
// are admin-only and hidden from supervisors (matching the route guard).
const ALL_LINKS = [
  { to: '/admin', icon: 'bar_chart', label: 'nav.stats' },
  { to: '/admin/services', icon: 'list_alt', label: 'admin.navServices', adminOnly: true },
  { to: '/admin/counters', icon: 'desktop_windows', label: 'nav.counters', adminOnly: true },
  { to: '/admin/agents', icon: 'badge', label: 'admin.navAgents', adminOnly: true },
  { to: '/admin/announcements', icon: 'campaign', label: 'admin.navAnnouncements', adminOnly: true }
]
const route = useRoute()
const { user, logout } = useAuth()
const links = computed(() => ALL_LINKS.filter((l) => !l.adminOnly || user.value?.role === 'admin'))
async function onLogout() {
  await logout()
  await navigateTo('/login')
}
</script>

<template>
  <div class="bg-background text-on-background min-h-screen">
    <aside class="hidden lg:flex flex-col h-screen fixed left-0 top-0 w-64 border-r border-slate-200 bg-slate-50 z-40">
      <div class="p-6 flex flex-col gap-1">
        <span class="text-primary font-black text-lg">{{ $t('nav.administration') }}</span>
        <span class="text-slate-500 text-xs uppercase tracking-wider">{{ $t('nav.portal') }}</span>
      </div>
      <nav class="flex-1 mt-4">
        <NuxtLink
          v-for="l in links"
          :key="l.to"
          :to="l.to"
          class="flex items-center gap-3 px-6 py-3 transition-all"
          :class="route.path === l.to
            ? 'bg-blue-50 text-primary font-bold border-r-4 border-primary'
            : 'text-slate-600 hover:bg-slate-100'"
        >
          <span class="material-symbols-outlined">{{ l.icon }}</span><span class="text-sm">{{ $t(l.label) }}</span>
        </NuxtLink>
        <div class="mt-4 border-t border-slate-200 pt-4">
          <NuxtLink to="/supervisor" class="flex items-center gap-3 px-6 py-3 text-slate-600 hover:bg-slate-100">
            <span class="material-symbols-outlined">monitoring</span><span class="text-sm">{{ $t('nav.supervision') }}</span>
          </NuxtLink>
          <NuxtLink to="/display" class="flex items-center gap-3 px-6 py-3 text-slate-600 hover:bg-slate-100">
            <span class="material-symbols-outlined">tv</span><span class="text-sm">{{ $t('nav.display') }}</span>
          </NuxtLink>
        </div>
      </nav>
      <div class="p-6 border-t border-slate-200 space-y-3">
        <div class="flex items-center gap-2 text-sm">
          <span class="material-symbols-outlined text-base text-primary">account_circle</span>
          <span class="font-semibold text-slate-700">{{ user?.name || $t('admin.userFallback') }}</span>
        </div>
        <button class="flex items-center gap-2 text-error hover:underline text-sm" @click="onLogout">
          <span class="material-symbols-outlined text-base">logout</span> {{ $t('nav.logout') }}
        </button>
        <NuxtLink to="/" class="flex items-center gap-2 text-slate-500 hover:text-primary text-sm">
          <span class="material-symbols-outlined text-base">home</span> {{ $t('nav.home') }}
        </NuxtLink>
      </div>
    </aside>

    <div class="lg:ml-64 flex flex-col min-h-screen">
      <header class="flex justify-between items-center px-8 h-16 bg-white border-b border-slate-200 sticky top-0 z-30">
        <h1 class="text-lg font-bold text-primary border-l-4 border-primary pl-3">{{ $t('common.appName') }}</h1>
        <div class="flex items-center gap-3">
          <span class="text-sm text-slate-500">{{ $t('admin.backoffice') }}</span>
          <LocaleSwitcher />
        </div>
      </header>
      <main class="p-8 pb-16 flex-grow">
        <slot />
      </main>
    </div>
  </div>
</template>
