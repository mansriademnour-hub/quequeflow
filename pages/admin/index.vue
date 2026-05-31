<script setup lang="ts">
// Admin · Reporting & Analytics. Real stats + Chart.js + filters + CSV/PDF export.
import { Bar, Doughnut } from 'vue-chartjs'
import {
  Chart as ChartJS, Title, Tooltip, Legend, BarElement, CategoryScale, LinearScale, ArcElement
} from 'chart.js'

ChartJS.register(Title, Tooltip, Legend, BarElement, CategoryScale, LinearScale, ArcElement)
definePageMeta({ layout: 'admin' })
const { t, locale } = useI18n()
const { loc } = useLocalized()

interface Summary {
  total: number; totalTrend: number | null
  avgWaitMin: number; avgWaitTrend: number | null
  avgHandleMin: number; avgHandleTrend: number | null
  absenteeismPct: number; absenteeismTrend: number | null
}

const filters = reactive({ period: '7d', serviceId: '', counterId: '', from: '', to: '' })
const query = computed(() => {
  const q: Record<string, string> = { period: filters.period }
  if (filters.serviceId) q.serviceId = filters.serviceId
  if (filters.counterId) q.counterId = filters.counterId
  if (filters.period === 'custom') {
    if (filters.from) q.from = filters.from
    if (filters.to) q.to = filters.to
  }
  return q
})

const { data: summary } = await useFetch<Summary>('/api/stats/summary', { query })
const { data: volume } = await useFetch<{ service: string; count: number }[]>('/api/stats/volume-by-service', { query })
const { data: dist } = await useFetch<{ total: number; byStatus: { status: string; count: number; pct: number }[] }>('/api/stats/status-distribution', { query })
const { data: services } = await useFetch<{ id: number; name: string; nameEn: string | null; nameAr: string | null }[]>('/api/services')
const { data: counters } = await useFetch<{ id: number; label: string }[]>('/api/counters')

const periodOptions = computed(() => [
  { value: '7d', label: t('admin.last7') },
  { value: '30d', label: t('admin.last30') },
  { value: 'month', label: t('admin.currentMonth') },
  { value: 'custom', label: t('admin.custom') }
])
const serviceFilterOptions = computed(() => [
  { value: '', label: t('admin.allServices') },
  ...(services.value ?? []).map((s) => ({ value: String(s.id), label: loc(s) }))
])
const counterFilterOptions = computed(() => [
  { value: '', label: t('admin.allCounters') },
  ...(counters.value ?? []).map((c) => ({ value: String(c.id), label: t('admin.counterLabel', { label: c.label }) }))
])

const page = ref(1)
const sessionsQuery = computed(() => ({ page: String(page.value), pageSize: '8' }))
const { data: sessions } = await useFetch<{ rows: any[]; total: number; page: number; pageSize: number }>(
  '/api/stats/agent-sessions',
  { query: sessionsQuery }
)
const lastPage = computed(() => Math.max(1, Math.ceil((sessions.value?.total ?? 0) / 8)))

const exportUrl = (format: string) =>
  `/api/stats/export?format=${format}&${new URLSearchParams(query.value).toString()}`

const statusLabel = (s: string) => t(`admin.ticketStatus.${s}`)
const fmtDateTime = (d: string | null) => (d ? new Date(d).toLocaleString(locale.value, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—')

const volumeChart = computed(() => ({
  labels: (volume.value ?? []).map((v) => v.service),
  datasets: [{ label: t('admin.thTickets'), data: (volume.value ?? []).map((v) => v.count), backgroundColor: '#001e40', borderRadius: 4 }]
}))
const distChart = computed(() => ({
  labels: (dist.value?.byStatus ?? []).map((s) => statusLabel(s.status)),
  datasets: [{
    data: (dist.value?.byStatus ?? []).map((s) => s.count),
    backgroundColor: ['#1e6b46', '#105ac0', '#ba1a1a', '#9a4a00', '#737780', '#6096ff']
  }]
}))
const chartOpts = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
const doughnutOpts = { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' as const } } }

// trend badge: positive=good when `goodWhenUp`
function badge(delta: number | null, goodWhenUp: boolean) {
  if (delta === null || delta === 0) return { text: '—', cls: 'text-slate-400', icon: 'remove' }
  const up = delta > 0
  const good = up === goodWhenUp
  return {
    text: `${up ? '+' : ''}${delta}%`,
    cls: good ? 'text-success' : 'text-error',
    icon: up ? 'trending_up' : 'trending_down'
  }
}
</script>

<template>
  <div class="space-y-8">
    <!-- Header + export -->
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-headline-lg text-primary">{{ $t('admin.reportingTitle') }}</h1>
        <p class="text-on-surface-variant">{{ $t('admin.reportingSub') }}</p>
      </div>
      <div class="flex gap-2">
        <a :href="exportUrl('csv')" class="flex items-center gap-2 border border-outline-variant px-4 py-2 rounded-lg text-primary hover:bg-slate-50">
          <span class="material-symbols-outlined text-base">download</span> CSV
        </a>
        <a :href="exportUrl('pdf')" class="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary-container">
          <span class="material-symbols-outlined text-base">picture_as_pdf</span> {{ $t('admin.pdfReport') }}
        </a>
      </div>
    </div>

    <!-- Filters -->
    <div class="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap gap-4 items-end">
      <div class="flex flex-col text-label-sm text-slate-500 uppercase w-44">
        <span class="mb-1">{{ $t('admin.period') }}</span>
        <SelectMenu v-model="filters.period" :options="periodOptions" />
      </div>
      <template v-if="filters.period === 'custom'">
        <label class="flex flex-col text-label-sm text-slate-500 uppercase">{{ $t('admin.from') }}
          <input v-model="filters.from" type="date" class="mt-1 rounded-lg border border-outline-variant px-3 py-2" />
        </label>
        <label class="flex flex-col text-label-sm text-slate-500 uppercase">{{ $t('admin.to') }}
          <input v-model="filters.to" type="date" class="mt-1 rounded-lg border border-outline-variant px-3 py-2" />
        </label>
      </template>
      <div class="flex flex-col text-label-sm text-slate-500 uppercase w-44">
        <span class="mb-1">{{ $t('admin.service') }}</span>
        <SelectMenu v-model="filters.serviceId" :options="serviceFilterOptions" />
      </div>
      <div class="flex flex-col text-label-sm text-slate-500 uppercase w-44">
        <span class="mb-1">{{ $t('admin.counter') }}</span>
        <SelectMenu v-model="filters.counterId" :options="counterFilterOptions" />
      </div>
    </div>

    <!-- KPI tiles -->
    <div class="grid grid-cols-1 md:grid-cols-4 gap-6">
      <div class="bg-white p-6 rounded-xl border border-slate-200">
        <span class="text-slate-500 text-label-lg uppercase">{{ $t('admin.kpiTotal') }}</span>
        <div class="flex items-end gap-2 mt-2">
          <span class="text-headline-lg text-primary">{{ summary?.total ?? 0 }}</span>
          <span class="text-sm mb-1 flex items-center" :class="badge(summary?.totalTrend ?? null, true).cls">
            <span class="material-symbols-outlined text-sm">{{ badge(summary?.totalTrend ?? null, true).icon }}</span>
            {{ badge(summary?.totalTrend ?? null, true).text }}
          </span>
        </div>
      </div>
      <div class="bg-white p-6 rounded-xl border border-slate-200">
        <span class="text-slate-500 text-label-lg uppercase">{{ $t('admin.kpiAvgWait') }}</span>
        <div class="flex items-end gap-2 mt-2">
          <span class="text-headline-lg text-primary">{{ summary?.avgWaitMin ?? 0 }} {{ $t('common.min') }}</span>
          <span class="text-sm mb-1 flex items-center" :class="badge(summary?.avgWaitTrend ?? null, false).cls">
            <span class="material-symbols-outlined text-sm">{{ badge(summary?.avgWaitTrend ?? null, false).icon }}</span>
            {{ badge(summary?.avgWaitTrend ?? null, false).text }}
          </span>
        </div>
      </div>
      <div class="bg-white p-6 rounded-xl border border-slate-200">
        <span class="text-slate-500 text-label-lg uppercase">{{ $t('admin.kpiAvgHandle') }}</span>
        <div class="flex items-end gap-2 mt-2">
          <span class="text-headline-lg text-primary">{{ summary?.avgHandleMin ?? 0 }} {{ $t('common.min') }}</span>
          <span class="text-sm mb-1 flex items-center" :class="badge(summary?.avgHandleTrend ?? null, false).cls">
            <span class="material-symbols-outlined text-sm">{{ badge(summary?.avgHandleTrend ?? null, false).icon }}</span>
            {{ badge(summary?.avgHandleTrend ?? null, false).text }}
          </span>
        </div>
      </div>
      <div class="bg-white p-6 rounded-xl border border-slate-200">
        <span class="text-slate-500 text-label-lg uppercase">{{ $t('admin.kpiAbsentee') }}</span>
        <div class="flex items-end gap-2 mt-2">
          <span class="text-headline-lg text-primary">{{ summary?.absenteeismPct ?? 0 }}%</span>
          <span class="text-sm mb-1 flex items-center" :class="badge(summary?.absenteeismTrend ?? null, false).cls">
            <span class="material-symbols-outlined text-sm">{{ badge(summary?.absenteeismTrend ?? null, false).icon }}</span>
            {{ badge(summary?.absenteeismTrend ?? null, false).text }}
          </span>
        </div>
      </div>
    </div>

    <!-- Charts -->
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div class="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200">
        <h2 class="text-headline-md text-primary mb-4">{{ $t('admin.volumeByService') }}</h2>
        <div class="h-64"><ClientOnly><Bar :data="volumeChart" :options="chartOpts" /></ClientOnly></div>
      </div>
      <div class="bg-white p-6 rounded-xl border border-slate-200">
        <h2 class="text-headline-md text-primary mb-4">{{ $t('admin.statusDist') }}</h2>
        <div class="h-64"><ClientOnly><Doughnut :data="distChart" :options="doughnutOpts" /></ClientOnly></div>
      </div>
    </div>

    <!-- Agent sessions -->
    <div class="bg-white p-6 rounded-xl border border-slate-200">
      <h2 class="text-headline-md text-primary mb-4">{{ $t('admin.agentSessions') }}</h2>
      <table class="w-full text-sm">
        <thead>
          <tr class="text-left text-label-lg text-slate-500 border-b border-slate-100">
            <th class="pb-3 px-2">{{ $t('admin.thAgent') }}</th><th class="pb-3 px-2">{{ $t('admin.thCounter') }}</th><th class="pb-3 px-2">{{ $t('admin.thStart') }}</th>
            <th class="pb-3 px-2">{{ $t('admin.thDuration') }}</th><th class="pb-3 px-2">{{ $t('admin.thTickets') }}</th><th class="pb-3 px-2">{{ $t('admin.thStatus') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in sessions?.rows" :key="s.id" class="border-b border-slate-50 hover:bg-slate-50">
            <td class="py-3 px-2 font-semibold">{{ s.agent }}</td>
            <td class="py-3 px-2">{{ s.counter ? $t('admin.counterLabel', { label: s.counter }) : '—' }}</td>
            <td class="py-3 px-2">{{ fmtDateTime(s.startedAt) }}</td>
            <td class="py-3 px-2">{{ s.durationMin }} {{ $t('common.min') }}</td>
            <td class="py-3 px-2">{{ s.ticketsServed }}</td>
            <td class="py-3 px-2">
              <span class="px-2 py-1 rounded text-xs font-bold uppercase"
                :class="s.status === 'en_service' ? 'bg-success-container text-on-success-container'
                  : s.status === 'en_pause' ? 'bg-orange-100 text-orange-700' : 'bg-slate-100 text-slate-600'">
                {{ $t(`admin.sessionStatus.${s.status}`) }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
      <div class="flex justify-between items-center mt-4 text-sm text-slate-500">
        <span>{{ $t('admin.showing', { n: sessions?.rows?.length ?? 0, total: sessions?.total ?? 0 }) }}</span>
        <div class="flex gap-2">
          <button :disabled="page <= 1" class="px-3 py-1 rounded border border-outline-variant disabled:opacity-40" @click="page--">‹</button>
          <span class="px-2 py-1">{{ page }} / {{ lastPage }}</span>
          <button :disabled="page >= lastPage" class="px-3 py-1 rounded border border-outline-variant disabled:opacity-40" @click="page++">›</button>
        </div>
      </div>
    </div>
  </div>
</template>
