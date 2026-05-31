<script setup lang="ts">
// Supervision — État du Service. Live manager cockpit: KPIs, overload alerts,
// counter/agent grid (with reassign), and hourly affluence. Refreshes on socket events.
import { COUNTER_STATUS } from '~/shared/constants'

interface Live {
  waiting: number
  maxWaitMin: number
  avgWaitMin: number
  countersActive: number
  countersTotal: number
  satisfaction: number
  satisfactionSource?: 'ratings' | 'proxy'
  ratingCount?: number
  ticketsToday?: number
  ticketsTrend?: number | null
  satisfactionTrend?: number | null
}
interface Alert {
  serviceId: number
  service: string
  maxWaitMin: number
  waitingCount: number
  openCounters: number
  severity: 'critical' | 'warning'
}
interface Counter {
  id: number
  label: string
  status: string
  pausedAt?: string | null
  avgHandlingSec?: number
  serviceId: number | null
  service?: { id: number; name: string } | null
  agent?: { id: number; name: string } | null
}
interface Agent { id: number; name: string }
interface ServiceLite { id: number; name: string }
interface HourPoint { hour: number; count: number }

const { data: live, refresh: refreshLive } = await useFetch<Live>('/api/stats/live')
const { data: alerts, refresh: refreshAlerts } = await useFetch<Alert[]>('/api/stats/alerts')
const { data: counters, refresh: refreshCounters } = await useFetch<Counter[]>('/api/counters')
const { data: hourly, refresh: refreshHourly } = await useFetch<HourPoint[]>('/api/stats/hourly')
const { data: hourlyYesterday } = await useFetch<HourPoint[]>('/api/stats/hourly', { query: { day: 'yesterday' } })
const { data: agents } = await useFetch<Agent[]>('/api/agents')
const { data: services } = await useFetch<ServiceLite[]>('/api/services')

// Hourly chart: capacity reference + today/yesterday comparison toggle.
const showYesterday = ref(false)
const chartCapacity = computed(() => {
  const peak = Math.max(0, ...(hourly.value ?? []).map((h) => h.count), ...(hourlyYesterday.value ?? []).map((h) => h.count))
  return Math.max(5, Math.ceil((peak + 2) / 5) * 5) // round capacity up to a tidy line above the peak
})

// Format helpers
function fmtAvg(sec?: number) {
  if (!sec) return '—'
  const m = Math.floor(sec / 60)
  const s = Math.round(sec % 60)
  return m ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`
}
function pausedMin(iso?: string | null) {
  if (!iso) return null
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
}
const trendArrow = (t?: number | null) => (t == null || t === 0 ? '' : t > 0 ? 'arrow_upward' : 'arrow_downward')

const { t } = useI18n()
const { loc } = useLocalized()
const { user, logout } = useAuth()
// Admins inherit the supervisor view; give them a link back to admin management
// (CRUD pages are admin-only, so this link is hidden from real supervisors).
const isAdmin = computed(() => user.value?.role === 'admin')
async function onLogout() {
  await logout()
  await navigateTo('/login')
}
// Localised counter-status label.
const statusLabel = (s: string) => t(`supervisor.status.${s}`)
const agentReassignOptions = computed(() => [
  { value: '', label: t('supervisor.free') },
  ...(agents.value ?? []).map((a) => ({ value: String(a.id), label: a.name }))
])
const serviceReassignOptions = computed(() => [
  { value: '', label: t('supervisor.none') },
  ...(services.value ?? []).map((s) => ({ value: String(s.id), label: loc(s) }))
])
const statusReassignOptions = computed(() => Object.values(COUNTER_STATUS).map((s) => ({ value: s, label: statusLabel(s) })))

// Demo Mode (hands-free traffic generator)
const demoRunning = ref(false)
async function refreshDemo() {
  demoRunning.value = (await $fetch<{ running: boolean }>('/api/demo/status')).running
}
async function toggleDemo() {
  await $fetch(demoRunning.value ? '/api/demo/stop' : '/api/demo/start', { method: 'POST' })
  await refreshDemo()
}

const search = ref('')
const filteredCounters = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return counters.value ?? []
  return (counters.value ?? []).filter((c) => c.agent?.name?.toLowerCase().includes(q))
})

function dotClass(status: string) {
  return {
    [COUNTER_STATUS.OPEN]: 'bg-emerald-500 ring-emerald-50',
    [COUNTER_STATUS.BUSY]: 'bg-blue-500 ring-blue-50',
    [COUNTER_STATUS.PAUSE]: 'bg-slate-300 ring-slate-100',
    [COUNTER_STATUS.CLOSED]: 'bg-slate-200 ring-slate-50'
  }[status] ?? 'bg-slate-200 ring-slate-50'
}

async function refreshAll() {
  await Promise.all([refreshLive(), refreshAlerts(), refreshCounters(), refreshHourly()])
}

// Reassign modal
const editing = ref<Counter | null>(null)
const form = reactive({ agentId: '' as string, serviceId: '' as string, status: '' })
function openEdit(c: Counter) {
  editing.value = c
  form.agentId = c.agent?.id ? String(c.agent.id) : ''
  form.serviceId = c.serviceId ? String(c.serviceId) : ''
  form.status = c.status
}
async function saveEdit() {
  if (!editing.value) return
  await $fetch(`/api/counters/${editing.value.id}/reassign`, {
    method: 'POST',
    body: {
      agentId: form.agentId ? Number(form.agentId) : null,
      serviceId: form.serviceId ? Number(form.serviceId) : null,
      status: form.status
    }
  })
  editing.value = null
  await refreshAll()
}
async function quickOpen(c: Counter) {
  await $fetch(`/api/counters/${c.id}/open`, { method: 'POST' })
  await refreshAll()
}

// Staff alert broadcast (real) + notification feed
const broadcastAck = ref(false)
const broadcasts = ref<{ id: number; message: string; at: string; read: boolean }[]>([])
const notifOpen = ref(false)
async function emergency() {
  try {
    await $fetch('/api/alerts/broadcast', { method: 'POST' })
    broadcastAck.value = true
    setTimeout(() => (broadcastAck.value = false), 3000)
  } catch {
    /* ignore — alert is best-effort */
  }
}
function onAlertBroadcast(p?: { id?: number; message?: string; at?: string }) {
  if (!p?.message) return
  broadcasts.value.unshift({
    id: p.id ?? Date.now(),
    message: p.message,
    at: p.at ?? new Date().toISOString(),
    read: false
  })
  broadcasts.value = broadcasts.value.slice(0, 20)
}
// Unread = current overload alerts + unacknowledged staff broadcasts.
const unreadCount = computed(() => (alerts.value?.length ?? 0) + broadcasts.value.filter((b) => !b.read).length)
function markAllRead() {
  broadcasts.value.forEach((b) => (b.read = true))
}
const fmtClock = (iso: string) =>
  new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

// Live updates: socket events + a slow periodic tick (waits grow over time).
let socket: ReturnType<typeof useSocket> | null = null
let poll: ReturnType<typeof setInterval> | undefined
const EVENTS = ['ticket:created', 'ticket:called', 'ticket:closed', 'ticket:absent', 'counter:status', 'rating:created']
onMounted(() => {
  socket = useSocket()
  EVENTS.forEach((e) => socket!.on(e, refreshAll))
  socket.on('alert:broadcast', onAlertBroadcast)
  poll = setInterval(refreshAll, 20000)
  refreshDemo()
})
onBeforeUnmount(() => {
  EVENTS.forEach((e) => socket?.off(e, refreshAll))
  socket?.off('alert:broadcast', onAlertBroadcast)
  clearInterval(poll)
})
</script>

<template>
  <div class="bg-background text-on-background min-h-screen">
    <!-- Sidebar -->
    <aside class="hidden lg:flex flex-col h-screen fixed left-0 top-0 w-64 border-r border-slate-200 bg-slate-50 z-40">
      <div class="p-6 flex flex-col gap-1">
        <span class="text-primary font-black text-lg">{{ $t('nav.administration') }}</span>
        <span class="text-slate-500 text-xs uppercase tracking-wider">{{ $t('nav.portal') }}</span>
      </div>
      <nav class="flex-1 mt-4">
        <span class="flex items-center gap-3 px-6 py-3 bg-blue-50 text-primary font-bold border-r-4 border-primary">
          <span class="material-symbols-outlined">dashboard</span><span class="text-sm">{{ $t('nav.overview') }}</span>
        </span>
        <NuxtLink to="/agent" class="flex items-center gap-3 px-6 py-3 text-slate-600 hover:bg-slate-100">
          <span class="material-symbols-outlined">desktop_windows</span><span class="text-sm">{{ $t('nav.counters') }}</span>
        </NuxtLink>
        <NuxtLink to="/admin" class="flex items-center gap-3 px-6 py-3 text-slate-600 hover:bg-slate-100">
          <span class="material-symbols-outlined">bar_chart</span><span class="text-sm">{{ $t('nav.stats') }}</span>
        </NuxtLink>
        <NuxtLink v-if="isAdmin" to="/admin/services" class="flex items-center gap-3 px-6 py-3 text-slate-600 hover:bg-slate-100">
          <span class="material-symbols-outlined">admin_panel_settings</span><span class="text-sm">{{ $t('nav.management') }}</span>
        </NuxtLink>
        <NuxtLink to="/display" class="flex items-center gap-3 px-6 py-3 text-slate-600 hover:bg-slate-100">
          <span class="material-symbols-outlined">tv</span><span class="text-sm">{{ $t('nav.display') }}</span>
        </NuxtLink>
      </nav>
      <div class="p-6 border-t border-slate-200 flex items-center gap-3">
        <div class="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center">
          <span class="material-symbols-outlined text-primary">badge</span>
        </div>
        <div class="flex flex-col">
          <span class="text-xs font-bold text-slate-800">{{ $t('supervisor.roleTitle') }}</span>
          <span class="text-[10px] text-slate-500 uppercase">{{ $t('supervisor.roleSub') }}</span>
        </div>
      </div>
    </aside>

    <div class="lg:ml-64 flex flex-col min-h-screen">
      <!-- Top bar -->
      <header class="flex justify-between items-center px-8 h-16 bg-white border-b border-slate-200 sticky top-0 z-30">
        <NuxtLink to="/" class="text-lg font-bold text-primary border-l-4 border-primary pl-3">{{ $t('common.appName') }}</NuxtLink>
        <div class="flex items-center gap-3">
          <LocaleSwitcher />
          <div class="relative">
            <input
              v-model="search"
              class="bg-slate-50 border-none rounded-lg text-sm pl-10 pr-4 py-2 w-64 focus:ring-2 focus:ring-primary"
              :placeholder="$t('supervisor.searchAgent')"
              type="text"
            />
            <span class="material-symbols-outlined absolute left-3 top-2 text-slate-400 text-sm">search</span>
          </div>
          <!-- Notification bell -->
          <div class="relative">
            <button
              class="p-2 rounded-full hover:bg-slate-100 text-slate-500 relative"
              :title="$t('supervisor.notifications')"
              @click="notifOpen = !notifOpen; markAllRead()"
            >
              <span class="material-symbols-outlined">notifications</span>
              <span
                v-if="unreadCount"
                class="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 bg-error text-white text-[10px] font-bold rounded-full flex items-center justify-center"
              >
                {{ unreadCount }}
              </span>
            </button>
            <div
              v-if="notifOpen"
              class="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-2xl border border-slate-200 z-50 overflow-hidden"
            >
              <div class="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <span class="font-bold text-slate-800 text-sm">{{ $t('supervisor.notifications') }}</span>
                <button class="text-[11px] text-primary hover:underline" @click="notifOpen = false">{{ $t('common.close') }}</button>
              </div>
              <div class="max-h-80 overflow-y-auto">
                <p v-if="!alerts?.length && !broadcasts.length" class="px-4 py-6 text-center text-sm text-slate-400">
                  {{ $t('supervisor.noNotifications') }}
                </p>
                <div
                  v-for="a in alerts"
                  :key="'al' + a.serviceId"
                  class="px-4 py-3 border-b border-slate-50 flex items-start gap-2"
                >
                  <span class="material-symbols-outlined text-error text-base mt-0.5" style="font-variation-settings: 'FILL' 1">warning</span>
                  <div>
                    <p class="text-xs font-bold text-slate-800">{{ $t('supervisor.overloadOn', { service: a.service }) }}</p>
                    <p class="text-[11px] text-slate-500">{{ $t('supervisor.alertWaitFile', { min: a.maxWaitMin, count: a.waitingCount }) }}</p>
                  </div>
                </div>
                <div
                  v-for="b in broadcasts"
                  :key="'bc' + b.id"
                  class="px-4 py-3 border-b border-slate-50 flex items-start gap-2"
                >
                  <span class="material-symbols-outlined text-primary text-base mt-0.5">campaign</span>
                  <div>
                    <p class="text-xs font-bold text-slate-800">{{ $t('supervisor.agentAlertAt', { time: fmtClock(b.at) }) }}</p>
                    <p class="text-[11px] text-slate-500">{{ b.message }}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <button class="p-2 rounded-full hover:bg-slate-100 text-slate-500" :title="$t('nav.logout')" @click="onLogout">
            <span class="material-symbols-outlined">logout</span>
          </button>
        </div>
      </header>

      <main class="p-8 pb-24 space-y-8">
        <!-- KPI cards -->
        <div class="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div class="bg-white p-6 rounded-xl border border-slate-200 flex flex-col">
            <span class="text-slate-500 text-label-lg uppercase">{{ $t('supervisor.kpiWaiting') }}</span>
            <span class="text-headline-lg text-primary mt-2">{{ live?.waiting ?? 0 }}</span>
            <span v-if="live?.ticketsToday != null" class="text-xs text-slate-400 mt-1 flex items-center gap-1">
              {{ $t('supervisor.kpiToday', { n: live.ticketsToday }) }}
              <span
                v-if="trendArrow(live.ticketsTrend)"
                class="flex items-center font-bold"
                :class="(live.ticketsTrend ?? 0) > 0 ? 'text-emerald-600' : 'text-error'"
              >
                <span class="material-symbols-outlined text-sm">{{ trendArrow(live.ticketsTrend) }}</span>
                {{ Math.abs(live.ticketsTrend ?? 0) }}%
              </span>
            </span>
          </div>
          <div class="bg-white p-6 rounded-xl border border-slate-200 flex flex-col">
            <span class="text-slate-500 text-label-lg uppercase">{{ $t('supervisor.kpiMaxWait') }}</span>
            <div class="flex items-end gap-2 mt-2">
              <span class="text-headline-lg" :class="(live?.maxWaitMin ?? 0) >= 20 ? 'text-error' : 'text-primary'">
                {{ live?.maxWaitMin ?? 0 }} {{ $t('common.min') }}
              </span>
              <span class="text-slate-400 text-xs mb-1">{{ $t('supervisor.kpiAvg', { n: live?.avgWaitMin ?? 0 }) }}</span>
            </div>
          </div>
          <div class="bg-white p-6 rounded-xl border border-slate-200 flex flex-col">
            <span class="text-slate-500 text-label-lg uppercase">{{ $t('supervisor.kpiActiveCounters') }}</span>
            <div class="flex items-end gap-2 mt-2">
              <span class="text-headline-lg text-primary">{{ String(live?.countersActive ?? 0).padStart(2, '0') }}</span>
              <span class="text-slate-400 text-xs mb-1">{{ $t('supervisor.kpiAvailable', { n: live?.countersTotal ?? 0 }) }}</span>
            </div>
          </div>
          <div class="bg-primary text-white p-6 rounded-xl flex flex-col">
            <span class="text-blue-200 text-label-lg uppercase">{{ $t('supervisor.kpiSatisfaction') }}</span>
            <div class="flex items-end gap-2 mt-2">
              <span class="text-headline-lg">{{ live?.satisfaction ?? 0 }}%</span>
              <span
                v-if="trendArrow(live?.satisfactionTrend)"
                class="text-xs font-bold mb-1 flex items-center"
                :class="(live?.satisfactionTrend ?? 0) > 0 ? 'text-emerald-300' : 'text-red-300'"
              >
                <span class="material-symbols-outlined text-sm">{{ trendArrow(live?.satisfactionTrend) }}</span>
                {{ Math.abs(live?.satisfactionTrend ?? 0) }}%
              </span>
            </div>
            <span class="text-[10px] text-blue-200/80 mt-1">
              {{ live?.satisfactionSource === 'ratings' ? $t('supervisor.satisfactionReviews', { n: live?.ratingCount }) : $t('supervisor.satisfactionEstimate') }}
            </span>
          </div>
        </div>

        <!-- Bento grid -->
        <div class="grid grid-cols-12 gap-6">
          <!-- Alerts + quick actions -->
          <section class="col-span-12 lg:col-span-4 flex flex-col gap-6">
            <div class="bg-white p-6 rounded-xl border-l-4 border-l-error border border-slate-200 shadow-sm">
              <div class="flex items-center justify-between mb-4">
                <h3 class="text-headline-md text-slate-900 flex items-center gap-2">
                  <span class="material-symbols-outlined text-error" style="font-variation-settings: 'FILL' 1">warning</span>
                  {{ $t('supervisor.overloadAlerts') }}
                </h3>
                <span class="bg-error-container text-error text-[10px] font-bold px-2 py-1 rounded">{{ $t('supervisor.priority') }}</span>
              </div>
              <div class="space-y-4">
                <p v-if="!alerts?.length" class="text-sm text-slate-400">{{ $t('supervisor.noAlerts') }}</p>
                <div
                  v-for="a in alerts"
                  :key="a.serviceId"
                  class="p-4 rounded-lg"
                  :class="a.severity === 'critical' ? 'bg-error-container/20' : 'bg-orange-50 border border-orange-100'"
                >
                  <div class="flex justify-between text-sm font-bold text-slate-800">
                    <span>{{ a.service }}</span>
                    <span :class="a.severity === 'critical' ? 'text-error' : 'text-orange-600'">{{ a.maxWaitMin }} min</span>
                  </div>
                  <p class="text-xs text-slate-500 mt-1">
                    {{ $t('supervisor.alertDetail', { count: a.waitingCount, open: a.openCounters }) }}
                  </p>
                </div>
              </div>
            </div>
            <div class="bg-white p-6 rounded-xl border border-slate-200">
              <h3 class="text-headline-md text-slate-900 mb-6">{{ $t('supervisor.quickActions') }}</h3>
              <div class="grid grid-cols-1 gap-3">
                <button
                  class="flex items-center justify-center gap-2 bg-primary text-white py-3 rounded-lg font-bold hover:bg-primary-container transition-all"
                  @click="openEdit(filteredCounters[0])"
                  :disabled="!filteredCounters.length"
                >
                  <span class="material-symbols-outlined text-sm">person_add</span> {{ $t('supervisor.reassignAgent') }}
                </button>
                <button
                  class="flex items-center justify-center gap-2 border-2 border-primary text-primary py-3 rounded-lg font-bold hover:bg-primary/5 transition-all"
                  @click="emergency"
                >
                  <span class="material-symbols-outlined text-sm">campaign</span> {{ $t('supervisor.alertAgents') }}
                </button>
                <button
                  class="flex items-center justify-center gap-2 py-3 rounded-lg font-bold transition-all"
                  :class="demoRunning ? 'bg-success text-white hover:opacity-90' : 'border-2 border-success text-success hover:bg-success/5'"
                  @click="toggleDemo"
                >
                  <span class="material-symbols-outlined text-sm">{{ demoRunning ? 'stop_circle' : 'play_circle' }}</span>
                  {{ demoRunning ? $t('supervisor.demoStop') : $t('supervisor.demoMode') }}
                </button>
                <p v-if="broadcastAck" class="text-xs text-success text-center font-semibold">{{ $t('supervisor.alertSent') }}</p>
              </div>
            </div>
          </section>

          <!-- Counter grid -->
          <section class="col-span-12 lg:col-span-8 bg-white p-8 rounded-xl border border-slate-200">
            <div class="flex items-center justify-between mb-8">
              <h2 class="text-headline-lg text-slate-900">{{ $t('supervisor.counterSurveillance') }}</h2>
              <div class="flex gap-3 text-xs text-slate-500">
                <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-emerald-500" /> {{ $t('supervisor.status.open') }}</span>
                <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-blue-500" /> {{ $t('supervisor.status.busy') }}</span>
                <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-slate-300" /> {{ $t('supervisor.status.pause') }}</span>
                <span class="flex items-center gap-1"><span class="w-2 h-2 rounded-full bg-slate-200" /> {{ $t('supervisor.status.closed') }}</span>
              </div>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-6">
              <div
                v-for="c in filteredCounters"
                :key="c.id"
                class="border border-slate-100 rounded-xl p-4 bg-slate-50 hover:border-blue-200 transition-colors cursor-pointer"
                :class="{ 'opacity-60': c.status === COUNTER_STATUS.CLOSED }"
                @click="openEdit(c)"
              >
                <div class="flex justify-between items-start mb-3">
                  <span class="bg-white w-8 h-8 rounded-lg flex items-center justify-center font-bold text-primary shadow-sm border border-slate-100">
                    {{ c.label }}
                  </span>
                  <span class="w-2.5 h-2.5 rounded-full ring-4" :class="dotClass(c.status)" />
                </div>
                <p class="text-xs font-bold text-slate-800 uppercase">{{ c.agent?.name || $t('supervisor.unavailable') }}</p>
                <p class="text-[10px] text-slate-500">{{ loc(c.service) || $t('supervisor.unassignedPost') }}</p>
                <div class="mt-2 flex items-center gap-1 text-[10px] text-slate-500">
                  <span class="material-symbols-outlined text-[13px]">timer</span>
                  {{ $t('supervisor.avgTimeShort', { avg: fmtAvg(c.avgHandlingSec) }) }}
                </div>
                <p
                  v-if="c.status === COUNTER_STATUS.PAUSE && pausedMin(c.pausedAt) != null"
                  class="text-[10px] text-amber-600 mt-0.5"
                >
                  {{ $t('supervisor.pausedSince', { n: pausedMin(c.pausedAt) }) }}
                </p>
                <div class="mt-3 pt-3 border-t border-slate-200 flex justify-between items-center">
                  <span class="text-[10px] font-bold text-slate-400">{{ statusLabel(c.status) }}</span>
                  <button
                    v-if="c.status === COUNTER_STATUS.CLOSED"
                    class="text-[10px] font-bold text-primary hover:underline"
                    @click.stop="quickOpen(c)"
                  >
                    {{ $t('supervisor.activate') }}
                  </button>
                  <span v-else class="material-symbols-outlined text-slate-300 text-lg">tune</span>
                </div>
              </div>
            </div>
          </section>
        </div>

        <!-- Hourly affluence (Chart.js line + capacity + yesterday comparison) -->
        <section class="bg-white p-8 rounded-xl border border-slate-200">
          <div class="flex items-center justify-between mb-6">
            <div>
              <h2 class="text-headline-lg text-slate-900">{{ $t('supervisor.hourlyTitle') }}</h2>
              <p class="text-sm text-slate-500">{{ $t('supervisor.hourlySub') }}</p>
            </div>
            <button
              class="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-bold transition-colors"
              :class="showYesterday ? 'bg-primary text-white' : 'border border-slate-200 text-slate-600 hover:bg-slate-50'"
              @click="showYesterday = !showYesterday"
            >
              <span class="material-symbols-outlined text-sm">compare_arrows</span> {{ $t('supervisor.compareYesterday') }}
            </button>
          </div>
          <div class="h-64 w-full">
            <ClientOnly>
              <HourlyChart
                :today="hourly ?? []"
                :yesterday="hourlyYesterday"
                :capacity="chartCapacity"
                :show-yesterday="showYesterday"
              />
              <template #fallback>
                <div class="h-full flex items-center justify-center text-slate-400 text-sm">{{ $t('supervisor.chartLoading') }}</div>
              </template>
            </ClientOnly>
          </div>
        </section>
      </main>
    </div>

    <!-- FAB -->
    <button
      class="fixed bottom-20 right-8 w-14 h-14 bg-error text-white rounded-full shadow-lg flex items-center justify-center hover:scale-105 transition-transform z-40"
      :title="$t('supervisor.fabTitle')"
      @click="emergency"
    >
      <span class="material-symbols-outlined" style="font-variation-settings: 'FILL' 1">campaign</span>
    </button>

    <!-- Reassign modal -->
    <div v-if="editing" class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" @click.self="editing = null">
      <div class="bg-white rounded-xl shadow-2xl w-full max-w-md p-6">
        <h3 class="text-headline-md text-primary mb-1">{{ $t('agent.counter', { label: editing.label }) }}</h3>
        <p class="text-sm text-slate-500 mb-6">{{ $t('supervisor.assignAndStatus') }}</p>
        <div class="space-y-4">
          <div>
            <label class="text-label-sm text-slate-500 uppercase">{{ $t('supervisor.agentField') }}</label>
            <SelectMenu v-model="form.agentId" :options="agentReassignOptions" class="mt-1" />
          </div>
          <div>
            <label class="text-label-sm text-slate-500 uppercase">{{ $t('supervisor.serviceField') }}</label>
            <SelectMenu v-model="form.serviceId" :options="serviceReassignOptions" class="mt-1" />
          </div>
          <div>
            <label class="text-label-sm text-slate-500 uppercase">{{ $t('supervisor.statusField') }}</label>
            <SelectMenu v-model="form.status" :options="statusReassignOptions" class="mt-1" />
          </div>
        </div>
        <div class="flex justify-end gap-3 mt-8">
          <button class="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg" @click="editing = null">{{ $t('common.cancel') }}</button>
          <button class="px-4 py-2 bg-primary text-white rounded-lg font-bold hover:bg-primary-container" @click="saveEdit">
            {{ $t('common.save') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
