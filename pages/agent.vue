<script setup lang="ts">
// Interface Agent — counter workstation. Ported from the Stitch mockup, driven by
// /api/counters/:id (+ /api/queue) and refreshed live via Socket.io.
import { COUNTER_STATUS_LABEL_FR, TICKET_STATUS } from '~/shared/constants'

interface ServiceLite { id: number; name: string; code: string }
interface TicketLite {
  id: number
  number: string
  priority: boolean
  status: string
  calledAt: string | null
  completedAt: string | null
  createdAt: string
  serviceId: number
  service?: ServiceLite
}
interface CounterLite {
  id: number
  label: string
  status: string
  serviceId: number | null
  service?: ServiceLite | null
  agent?: { id: number; name: string; avatarUrl: string | null } | null
}
interface Station {
  counter: CounterLite
  current: TicketLite | null
  kpis: { processedToday: number; avgHandlingSec: number }
  history: TicketLite[]
}

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { loc } = useLocalized()
const { user, logout } = useAuth()

// Only supervisors/admins may operate an arbitrary counter; agents are pinned to
// their own (the query param is ignored for them — enforced server-side too).
const isPrivileged = computed(() => ['admin', 'supervisor'].includes(user.value?.role ?? ''))
const myCounterId = computed(() => user.value?.counterId ?? null)
const hasCounter = computed(() => isPrivileged.value || !!myCounterId.value)
const counterId = computed(() => {
  if (isPrivileged.value) return Number(route.query.counter) || myCounterId.value || 1
  return myCounterId.value ?? 0 // agent: own counter only
})
async function onLogout() {
  await logout()
  await navigateTo('/login')
}

const { data: counters } = await useFetch<CounterLite[]>('/api/counters')
const { data: services } = await useFetch<ServiceLite[]>('/api/services')
const { data: station, refresh: refreshStation } = await useFetch<Station>(
  () => `/api/counters/${counterId.value}`
)
const { data: queueAll, refresh: refreshQueue } = await useFetch<TicketLite[]>('/api/queue')

const busy = ref(false)
const errorMsg = ref('')

const current = computed(() => station.value?.current ?? null)
const serviceId = computed(() => station.value?.counter?.serviceId ?? null)
const filteredQueue = computed(() =>
  (queueAll.value ?? []).filter((t) => !serviceId.value || t.serviceId === serviceId.value)
)

function selectCounter(id: string | number) {
  router.replace({ query: { counter: String(id) } })
}
const counterOptions = computed(() =>
  (counters.value ?? []).map((c) => ({
    value: String(c.id),
    label: `${t('agent.counter', { label: c.label })} — ${c.agent?.name || t('common.free')}`
  }))
)

async function refreshAll() {
  await Promise.all([refreshStation(), refreshQueue()])
}

async function action(fn: () => Promise<unknown>) {
  if (busy.value) return
  busy.value = true
  errorMsg.value = ''
  try {
    await fn()
    await refreshAll()
  } catch (e: unknown) {
    const err = e as { data?: { statusMessage?: string }; statusMessage?: string }
    errorMsg.value = err?.data?.statusMessage || err?.statusMessage || t('common.error')
  } finally {
    busy.value = false
  }
}

const callNext = () =>
  action(() => $fetch(`/api/counters/${counterId.value}/call-next`, { method: 'POST' }))
const recall = () =>
  action(() => $fetch(`/api/tickets/${current.value!.id}/recall`, { method: 'POST' }))
const markAbsent = () =>
  action(() => $fetch(`/api/tickets/${current.value!.id}/absent`, { method: 'POST' }))
// Satisfaction rating prompt shown after a ticket is closed.
const ratingTicket = ref<{ id: number; number: string } | null>(null)
let ratingTimer: ReturnType<typeof setTimeout> | undefined
async function closeTicket() {
  const t = current.value
  await action(() => $fetch(`/api/tickets/${t!.id}/close`, { method: 'POST' }))
  if (t && !errorMsg.value) {
    ratingTicket.value = { id: t.id, number: t.number }
    clearTimeout(ratingTimer)
    ratingTimer = setTimeout(() => (ratingTicket.value = null), 12000) // don't block the agent
  }
}
async function rate(score: number) {
  const t = ratingTicket.value
  ratingTicket.value = null
  clearTimeout(ratingTimer)
  if (!t) return
  try {
    await $fetch(`/api/tickets/${t.id}/rate`, { method: 'POST', body: { score } })
  } catch {
    /* rating is best-effort — ignore failures */
  }
}
function skipRating() {
  ratingTicket.value = null
  clearTimeout(ratingTimer)
}

// Ticket transfer to another service
const transferOpen = ref(false)
const transferServiceId = ref('')
function openTransfer() {
  transferServiceId.value = ''
  transferOpen.value = true
}
function confirmTransfer() {
  const id = current.value?.id
  const serviceId = Number(transferServiceId.value)
  if (!id || !serviceId) return
  transferOpen.value = false
  action(() => $fetch(`/api/tickets/${id}/transfer`, { method: 'POST', body: { serviceId } }))
}
// Other services the current ticket can be transferred to (exclude its own).
const transferTargets = computed(() =>
  (services.value ?? []).filter((s) => s.id !== current.value?.serviceId)
)
const transferOptions = computed(() =>
  transferTargets.value.map((s) => ({ value: String(s.id), label: loc(s) }))
)

// Staff alert banner (supervisor → agents broadcast)
const staffAlert = ref<string | null>(null)
let staffAlertTimer: ReturnType<typeof setTimeout> | undefined
function onStaffAlert(p?: { message?: string }) {
  if (!p?.message) return
  staffAlert.value = p.message
  clearTimeout(staffAlertTimer)
  staffAlertTimer = setTimeout(() => (staffAlert.value = null), 15000)
}

// Live updates
let socket: ReturnType<typeof useSocket> | null = null
const EVENTS = ['ticket:created', 'ticket:called', 'ticket:closed', 'ticket:absent', 'counter:status']
onMounted(() => {
  socket = useSocket()
  EVENTS.forEach((ev) => socket!.on(ev, refreshAll))
  socket.on('alert:broadcast', onStaffAlert)
})
onBeforeUnmount(() => {
  EVENTS.forEach((ev) => socket?.off(ev, refreshAll))
  socket?.off('alert:broadcast', onStaffAlert)
  clearTimeout(ratingTimer)
  clearTimeout(staffAlertTimer)
})

// Helpers
const fmtTime = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '--'
function fmtDuration(sec: number) {
  const m = Math.floor(sec / 60)
  const s = Math.round(sec % 60)
  return `${m}m ${String(s).padStart(2, '0')}s`
}
function historyDuration(t: TicketLite) {
  if (t.status === TICKET_STATUS.ABSENT || !t.calledAt || !t.completedAt) return '--'
  return fmtDuration((new Date(t.completedAt).getTime() - new Date(t.calledAt).getTime()) / 1000)
}
const avgHandling = computed(() =>
  station.value ? fmtDuration(station.value.kpis.avgHandlingSec) : '0m 00s'
)
const waitMinutes = (t: TicketLite) =>
  Math.max(0, Math.round((Date.now() - new Date(t.createdAt).getTime()) / 60000))
</script>

<template>
  <div class="bg-background text-on-background min-h-screen flex flex-col">
    <!-- Top bar -->
    <header
      class="flex justify-between items-center px-8 h-16 w-full bg-white border-b border-slate-200 fixed top-0 z-50"
    >
      <NuxtLink to="/" class="text-lg font-bold text-primary border-l-4 border-primary pl-3">
        {{ $t('common.appName') }}
      </NuxtLink>
      <div class="flex items-center gap-4">
        <LocaleSwitcher />
        <div class="text-right">
          <p class="text-label-lg text-primary">{{ station?.counter?.agent?.name || $t('agent.role') }}</p>
          <p class="text-label-sm text-on-surface-variant">
            {{ $t('agent.counterAgent', { label: station?.counter?.label }) }}
          </p>
        </div>
        <div class="h-10 w-10 rounded-full bg-surface-container-high flex items-center justify-center">
          <span class="material-symbols-outlined text-primary">person</span>
        </div>
        <button class="p-2 rounded-full hover:bg-slate-100 text-slate-500" :title="$t('nav.logout')" @click="onLogout">
          <span class="material-symbols-outlined">logout</span>
        </button>
      </div>
    </header>

    <!-- Staff alert banner (broadcast from supervision) -->
    <Transition name="fade">
      <div
        v-if="staffAlert"
        class="fixed top-16 left-0 lg:left-64 right-0 z-40 bg-error text-white px-8 py-3 flex items-center gap-3 shadow-md"
      >
        <span class="material-symbols-outlined" style="font-variation-settings: 'FILL' 1">campaign</span>
        <span class="font-semibold flex-grow">{{ staffAlert }}</span>
        <button class="p-1 rounded hover:bg-white/20" :title="$t('common.close')" @click="staffAlert = null">
          <span class="material-symbols-outlined">close</span>
        </button>
      </div>
    </Transition>

    <!-- Sidebar -->
    <nav class="hidden lg:flex flex-col h-screen fixed left-0 top-0 w-64 bg-slate-50 border-r border-slate-200 pt-20">
      <div class="px-6 mb-8">
        <p class="text-primary font-black text-headline-md">{{ $t('nav.administration') }}</p>
        <p class="text-label-sm text-slate-500">{{ $t('nav.portal') }}</p>
      </div>
      <div class="flex flex-col gap-1 px-3">
        <NuxtLink to="/supervisor" class="flex items-center gap-3 px-3 py-3 text-slate-600 hover:bg-slate-100 rounded-lg">
          <span class="material-symbols-outlined">dashboard</span><span>{{ $t('nav.overview') }}</span>
        </NuxtLink>
        <span class="flex items-center gap-3 px-3 py-3 bg-blue-50 text-primary font-bold border-r-4 border-primary rounded-lg">
          <span class="material-symbols-outlined">desktop_windows</span><span>{{ $t('nav.counters') }}</span>
        </span>
        <NuxtLink to="/admin" class="flex items-center gap-3 px-3 py-3 text-slate-600 hover:bg-slate-100 rounded-lg">
          <span class="material-symbols-outlined">bar_chart</span><span>{{ $t('nav.stats') }}</span>
        </NuxtLink>
        <NuxtLink to="/display" class="flex items-center gap-3 px-3 py-3 text-slate-600 hover:bg-slate-100 rounded-lg">
          <span class="material-symbols-outlined">tv</span><span>{{ $t('nav.display') }}</span>
        </NuxtLink>
      </div>
      <!-- Counter selector — supervisor/admin override only; agents are pinned to their own counter -->
      <div v-if="isPrivileged" class="px-6 mt-auto mb-24">
        <label class="text-label-sm text-slate-500 uppercase">{{ $t('agent.operatedPost') }}</label>
        <SelectMenu
          class="mt-1"
          :model-value="String(counterId)"
          :options="counterOptions"
          @update:model-value="selectCounter"
        />
      </div>
    </nav>

    <!-- Main -->
    <main class="lg:ml-64 mt-16 p-8 flex-grow pb-24">
      <!-- Agent with no assigned counter: nothing to operate. -->
      <div v-if="!hasCounter" class="max-w-2xl mx-auto mt-20 bg-white border border-slate-200 rounded-xl p-10 text-center">
        <span class="material-symbols-outlined text-6xl text-slate-300 mb-4">desktop_access_disabled</span>
        <p class="text-headline-md text-primary mb-2">{{ $t('agent.noCounterTitle') }}</p>
        <p class="text-body-md text-on-surface-variant">{{ $t('agent.noCounterHint') }}</p>
      </div>
      <div v-else class="max-w-7xl mx-auto grid grid-cols-12 gap-8">
        <!-- Header info panel -->
        <div class="col-span-12 bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap gap-4 justify-between items-center">
          <div class="flex items-center gap-6">
            <div class="w-16 h-16 bg-primary-container text-on-primary-container rounded-lg flex items-center justify-center">
              <span class="material-symbols-outlined text-[32px]">desktop_windows</span>
            </div>
            <div>
              <h1 class="text-headline-lg text-primary">{{ $t('agent.counter', { label: station?.counter?.label }) }}</h1>
              <p class="text-body-md text-on-surface-variant">
                {{ $t('agent.assignedService') }}
                <span class="font-semibold text-secondary">
                  {{ loc(station?.counter?.service) || $t('agent.notAssigned') }}
                </span>
                · <span class="text-on-surface-variant">{{ COUNTER_STATUS_LABEL_FR[station?.counter?.status as keyof typeof COUNTER_STATUS_LABEL_FR] }}</span>
              </p>
            </div>
          </div>
          <div class="flex gap-4">
            <div class="text-center px-6 py-2 border-r border-slate-100">
              <p class="text-label-sm text-slate-500 uppercase">{{ $t('agent.ticketsHandled') }}</p>
              <p class="text-headline-md text-primary">{{ station?.kpis?.processedToday ?? 0 }}</p>
            </div>
            <div class="text-center px-6 py-2">
              <p class="text-label-sm text-slate-500 uppercase">{{ $t('agent.avgTime') }}</p>
              <p class="text-headline-md text-primary">{{ avgHandling }}</p>
            </div>
          </div>
        </div>

        <!-- Central call control -->
        <div class="col-span-12 lg:col-span-8 flex flex-col gap-8">
          <div
            class="bg-white border-2 rounded-xl p-10 flex flex-col items-center justify-center text-center shadow-sm relative min-h-[340px]"
            :class="current ? 'border-primary' : 'border-slate-200'"
          >
            <template v-if="current">
              <div class="absolute top-0 right-0 p-4">
                <span class="px-3 py-1 bg-green-100 text-green-800 rounded-full text-label-lg">{{ $t('agent.inProgress') }}</span>
              </div>
              <p class="text-label-lg text-slate-500 mb-2 uppercase tracking-widest">
                {{ $t('agent.currentTicketNumber') }}
              </p>
              <div class="text-display-xl text-primary mb-2 leading-none">{{ current.number }}</div>
              <p class="text-body-lg text-slate-600 mb-8">
                {{ $t('agent.calledAt', { service: loc(current.service), time: fmtTime(current.calledAt) }) }}
              </p>
              <div class="grid grid-cols-2 w-full gap-4 max-w-2xl">
                <button
                  :disabled="busy"
                  class="flex items-center justify-center gap-3 bg-secondary text-white py-5 px-6 rounded-xl text-headline-md hover:bg-primary transition-colors shadow-md disabled:opacity-50"
                  @click="recall"
                >
                  <span class="material-symbols-outlined text-[28px]">campaign</span> {{ $t('agent.recall') }}
                </button>
                <button
                  :disabled="busy"
                  class="flex items-center justify-center gap-3 bg-error text-white py-5 px-6 rounded-xl text-headline-md hover:opacity-90 transition-opacity shadow-md disabled:opacity-50"
                  @click="markAbsent"
                >
                  <span class="material-symbols-outlined text-[28px]">person_off</span> {{ $t('agent.absent') }}
                </button>
                <button
                  :disabled="busy"
                  class="col-span-2 flex items-center justify-center gap-3 border-2 border-secondary text-secondary py-4 px-6 rounded-xl text-headline-md hover:bg-secondary-fixed transition-colors disabled:opacity-50"
                  @click="openTransfer"
                >
                  <span class="material-symbols-outlined text-[28px]">swap_horiz</span> {{ $t('agent.transfer') }}
                </button>
                <button
                  :disabled="busy"
                  class="col-span-2 flex items-center justify-center gap-3 bg-primary text-white py-6 px-6 rounded-xl text-headline-md hover:bg-primary-container transition-colors shadow-lg disabled:opacity-50"
                  @click="closeTicket"
                >
                  <span class="material-symbols-outlined text-[32px]">check_circle</span>
                  {{ $t('agent.closeTicket') }}
                </button>
              </div>
            </template>

            <template v-else>
              <span class="material-symbols-outlined text-6xl text-slate-300 mb-4">hourglass_empty</span>
              <p class="text-headline-md text-slate-500 mb-8">{{ $t('agent.noCurrentTicket') }}</p>
              <button
                :disabled="busy || filteredQueue.length === 0"
                class="flex items-center justify-center gap-3 bg-primary text-white py-6 px-12 rounded-xl text-headline-md hover:bg-primary-container transition-colors shadow-lg disabled:opacity-40"
                @click="callNext"
              >
                <span class="material-symbols-outlined text-[32px]">arrow_forward</span>
                {{ $t('agent.callNext') }}
              </button>
            </template>
          </div>

          <p v-if="errorMsg" class="text-error font-semibold text-center -mt-4">{{ errorMsg }}</p>

          <!-- Call history -->
          <div class="bg-white border border-slate-200 rounded-xl p-6">
            <div class="flex justify-between items-center mb-4">
              <h2 class="text-headline-md text-primary">{{ $t('agent.callHistory') }}</h2>
              <span class="material-symbols-outlined text-slate-400">history</span>
            </div>
            <table class="w-full">
              <thead>
                <tr class="text-left text-label-lg text-slate-500 border-b border-slate-100">
                  <th class="pb-3 px-2">{{ $t('agent.thTicket') }}</th>
                  <th class="pb-3 px-2">{{ $t('agent.thCallTime') }}</th>
                  <th class="pb-3 px-2">{{ $t('agent.thDuration') }}</th>
                  <th class="pb-3 px-2">{{ $t('agent.thStatus') }}</th>
                </tr>
              </thead>
              <tbody class="text-on-surface text-body-md">
                <tr v-if="!station?.history?.length">
                  <td colspan="4" class="py-6 text-center text-slate-400">{{ $t('agent.noCallsYet') }}</td>
                </tr>
                <tr
                  v-for="t in station?.history"
                  :key="t.id"
                  class="border-b border-slate-50 hover:bg-slate-50 transition-colors"
                >
                  <td class="py-4 px-2 font-semibold">{{ t.number }}</td>
                  <td class="py-4 px-2">{{ fmtTime(t.calledAt) }}</td>
                  <td class="py-4 px-2">{{ historyDuration(t) }}</td>
                  <td class="py-4 px-2">
                    <span
                      v-if="t.status === 'absent'"
                      class="px-2 py-1 bg-error-container text-error rounded text-xs font-bold uppercase"
                      >{{ $t('agent.statusAbsent') }}</span
                    >
                    <span v-else class="px-2 py-1 bg-slate-100 text-slate-600 rounded text-xs font-bold uppercase"
                      >{{ $t('agent.statusClosed') }}</span
                    >
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Queue sidebar -->
        <div class="col-span-12 lg:col-span-4 flex flex-col gap-6">
          <div class="bg-white border border-slate-200 rounded-xl flex flex-col shadow-sm overflow-hidden">
            <div class="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <div>
                <h2 class="text-headline-md text-primary">{{ $t('agent.queue') }}</h2>
                <p class="text-label-sm text-slate-500">{{ $t('agent.peopleWaiting', { n: filteredQueue.length }) }}</p>
              </div>
              <span class="material-symbols-outlined text-primary">groups</span>
            </div>
            <div class="p-4 flex flex-col gap-3 max-h-[60vh] overflow-y-auto">
              <p v-if="!filteredQueue.length" class="text-center text-slate-400 py-8">{{ $t('agent.queueEmpty') }}</p>
              <div
                v-for="t in filteredQueue"
                :key="t.id"
                class="p-4 rounded-xl"
                :class="t.priority ? 'border-2 border-secondary-container bg-blue-50/30' : 'border border-slate-100 bg-white'"
              >
                <div class="flex justify-between items-start mb-2">
                  <span class="text-headline-md text-primary">{{ t.number }}</span>
                  <span
                    v-if="t.priority"
                    class="material-symbols-outlined text-secondary"
                    style="font-variation-settings: 'FILL' 1"
                    >star</span
                  >
                </div>
                <div class="flex justify-between items-center text-sm">
                  <span
                    v-if="t.priority"
                    class="px-2 py-0.5 bg-secondary text-white rounded text-[10px] font-bold uppercase"
                    >{{ $t('agent.priorityBadge') }}</span
                  >
                  <span v-else class="text-on-surface-variant">{{ loc(t.service) }}</span>
                  <span class="text-on-surface-variant flex items-center gap-1">
                    <span class="material-symbols-outlined text-[16px]">schedule</span>
                    {{ waitMinutes(t) }} {{ $t('common.min') }}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div class="bg-primary text-white rounded-xl p-6 text-center">
            <span class="material-symbols-outlined text-[40px] mb-2">info</span>
            <h3 class="text-headline-md mb-2">{{ $t('agent.postState') }}</h3>
            <p class="text-body-md opacity-80">
              {{ $t('agent.postSummary', { waiting: filteredQueue.length, done: station?.kpis?.processedToday ?? 0 }) }}
            </p>
          </div>
        </div>
      </div>
    </main>

    <!-- Transfer modal -->
    <div
      v-if="transferOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      @click.self="transferOpen = false"
    >
      <div class="bg-white rounded-xl shadow-2xl w-full max-w-md p-6">
        <h3 class="text-headline-md text-primary mb-1">{{ $t('agent.transferTitle', { number: current?.number }) }}</h3>
        <p class="text-sm text-slate-500 mb-6">
          {{ $t('agent.transferDesc') }}
        </p>
        <label class="text-label-sm text-slate-500 uppercase">{{ $t('agent.targetService') }}</label>
        <SelectMenu
          v-model="transferServiceId"
          :options="transferOptions"
          :placeholder="$t('agent.chooseService')"
          class="mt-1"
        />
        <div class="flex justify-end gap-3 mt-8">
          <button class="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg" @click="transferOpen = false">
            {{ $t('common.cancel') }}
          </button>
          <button
            class="px-4 py-2 bg-secondary text-white rounded-lg font-bold hover:bg-primary disabled:opacity-50"
            :disabled="!transferServiceId"
            @click="confirmTransfer"
          >
            {{ $t('agent.transfer') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Satisfaction rating prompt (after close) -->
    <div
      v-if="ratingTicket"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      @click.self="skipRating"
    >
      <div class="bg-white rounded-xl shadow-2xl w-full max-w-md p-8 text-center">
        <h3 class="text-headline-md text-primary mb-1">{{ $t('agent.ratingClosed', { number: ratingTicket.number }) }}</h3>
        <p class="text-sm text-slate-500 mb-6">{{ $t('agent.ratingQuestion') }}</p>
        <div class="flex justify-center gap-2 mb-6">
          <button
            v-for="n in 5"
            :key="n"
            class="h-14 w-14 rounded-xl border border-slate-200 flex items-center justify-center text-slate-300 hover:text-secondary hover:border-secondary transition-colors"
            :title="`${n} / 5`"
            @click="rate(n)"
          >
            <span class="material-symbols-outlined text-[32px]" style="font-variation-settings: 'FILL' 1">star</span>
          </button>
        </div>
        <button class="text-on-surface-variant hover:text-primary text-label-lg" @click="skipRating">
          {{ $t('agent.skip') }}
        </button>
      </div>
    </div>
  </div>
</template>
