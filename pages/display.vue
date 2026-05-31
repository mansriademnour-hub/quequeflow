<script setup lang="ts">
// Affichage Public — waiting-room TV. Ported from the Stitch mockup, populated by
// /api/display and updated live: new calls light up the hero with a blink.
definePageMeta({ layout: false })

interface Call {
  id: number
  number: string
  counter: { label: string } | null
  service: { name: string } | null
}
interface UpcomingTicket { id: number; number: string; priority: boolean }
interface UpcomingGroup {
  serviceId: number
  name: string
  nameEn: string | null
  nameAr: string | null
  code: string
  icon: string | null
  waitingCount: number
  tickets: UpcomingTicket[]
}

const { loc } = useLocalized()
const { data, refresh } = await useFetch<{ calls: Call[]; upcoming: UpcomingGroup[] }>('/api/display')
const { data: announcements } = await useFetch<{ id: number; message: string; messageEn: string | null; messageAr: string | null }[]>('/api/announcements')

const hero = computed(() => data.value?.calls?.[0] ?? null)
const secondary = computed(() => (data.value?.calls ?? []).slice(1, 3))
const upcoming = computed(() => data.value?.upcoming ?? [])

// Blink the hero for a few seconds on a new/recalled ticket.
const blink = ref(false)
let blinkTimer: ReturnType<typeof setTimeout> | undefined
function triggerBlink() {
  blink.value = true
  clearTimeout(blinkTimer)
  blinkTimer = setTimeout(() => (blink.value = false), 6000)
}

// Live clock (locale-aware)
const { locale } = useI18n()
const now = ref(new Date())
let clock: ReturnType<typeof setInterval> | undefined
const dateStr = computed(() =>
  now.value.toLocaleDateString(locale.value, { weekday: 'long', day: 'numeric', month: 'long' })
)
const timeStr = computed(() =>
  now.value.toLocaleTimeString(locale.value, { hour: '2-digit', minute: '2-digit' })
)

// Audio call announcement (chime + spoken "Ticket P 0 4 2, guichet 3").
const announcer = useAnnouncer()

interface CalledPayload { ticket?: { number?: string }; counter?: { label?: string } | null }

let socket: ReturnType<typeof useSocket> | null = null
const onCalled = (payload?: CalledPayload) => {
  refresh()
  triggerBlink()
  if (payload?.ticket?.number) announcer.announce(payload.ticket.number, payload.counter?.label)
}
const onOther = () => refresh()
const onRecalled = (payload?: CalledPayload) => {
  triggerBlink()
  if (payload?.ticket?.number) announcer.announce(payload.ticket.number, payload.counter?.label)
}

onMounted(() => {
  clock = setInterval(() => (now.value = new Date()), 1000)
  announcer.load()
  socket = useSocket()
  socket.on('ticket:called', onCalled)
  socket.on('ticket:recalled', onRecalled)
  socket.on('ticket:created', onOther)
  socket.on('ticket:closed', onOther)
  socket.on('ticket:absent', onOther)
})
onBeforeUnmount(() => {
  clearInterval(clock)
  clearTimeout(blinkTimer)
  socket?.off('ticket:called', onCalled)
  socket?.off('ticket:recalled', onRecalled)
  socket?.off('ticket:created', onOther)
  socket?.off('ticket:closed', onOther)
  socket?.off('ticket:absent', onOther)
})

const tickerText = computed(() =>
  (announcements.value ?? []).map((a) => loc(a, 'message')).join('      •      ')
)
</script>

<template>
  <div class="bg-primary text-white h-screen flex flex-col overflow-hidden">
    <!-- Header -->
    <header class="bg-primary-container h-24 flex justify-between items-center px-10 border-b border-white/10 shrink-0">
      <div class="flex items-center gap-6">
        <div class="text-blue-50 border-l-4 border-blue-200 pl-4">
          <h1 class="text-headline-lg tracking-tight">{{ $t('common.appName') }}</h1>
        </div>
        <div class="h-10 w-px bg-white/20" />
        <div class="flex items-center gap-3">
          <span class="material-symbols-outlined text-4xl text-blue-200">calendar_today</span>
          <div class="flex flex-col">
            <span class="text-label-lg uppercase tracking-widest text-blue-200">{{ dateStr }}</span>
            <span class="text-headline-md font-bold">{{ timeStr }}</span>
          </div>
        </div>
      </div>
      <div class="flex items-center gap-4">
        <LocaleSwitcher dark />
        <button
          class="h-14 w-14 rounded-xl border border-white/10 bg-blue-900/50 flex items-center justify-center hover:bg-blue-900/80 transition-colors"
          :title="announcer.enabled.value ? $t('display.soundOn') : $t('display.soundOff')"
          @click="announcer.toggle()"
        >
          <span class="material-symbols-outlined text-3xl" :class="announcer.enabled.value ? 'text-blue-100' : 'text-blue-400/50'">
            {{ announcer.enabled.value ? 'volume_up' : 'volume_off' }}
          </span>
        </button>
        <div class="bg-blue-900/50 px-6 py-3 rounded-xl border border-white/10">
          <span class="text-label-lg text-blue-200 block mb-1">{{ $t('display.weather') }}</span>
          <div class="flex items-center gap-3">
            <span class="material-symbols-outlined text-3xl">wb_sunny</span>
            <span class="text-headline-md font-bold">22°C</span>
          </div>
        </div>
      </div>
    </header>

    <!-- Main -->
    <main class="flex-grow flex p-10 gap-10 overflow-hidden">
      <!-- Active calls -->
      <section class="flex-grow flex flex-col gap-6">
        <div class="flex items-center gap-4 mb-4">
          <span class="material-symbols-outlined text-blue-300 text-4xl" style="font-variation-settings: 'FILL' 1">campaign</span>
          <h2 class="text-headline-lg uppercase tracking-tighter">{{ $t('display.callingNow') }}</h2>
        </div>

        <div class="grid grid-cols-1 gap-6 flex-grow">
          <!-- Hero (last called) -->
          <div
            class="bg-secondary text-white rounded-xl flex items-center justify-between px-16 h-1/2 border-4 border-inverse-primary transition-shadow"
            :class="{ 'pulse-active': blink }"
          >
            <template v-if="hero">
              <div class="flex flex-col">
                <span class="text-label-lg uppercase tracking-[0.3em] opacity-80">{{ $t('display.ticket') }}</span>
                <span class="text-display-xl leading-none">{{ hero.number }}</span>
              </div>
              <span class="material-symbols-outlined text-9xl text-inverse-primary">arrow_forward</span>
              <div class="flex flex-col items-end">
                <span class="text-label-lg uppercase tracking-[0.3em] opacity-80">{{ $t('display.counter') }}</span>
                <span class="text-display-xl leading-none">{{ hero.counter?.label }}</span>
              </div>
            </template>
            <div v-else class="w-full text-center">
              <span class="text-display-lg opacity-60">{{ $t('display.waitingForCalls') }}</span>
            </div>
          </div>

          <!-- Secondary calls -->
          <div class="grid grid-cols-1 gap-4 h-1/2 overflow-hidden">
            <div
              v-for="c in secondary"
              :key="c.id"
              class="bg-primary-container border border-white/10 rounded-xl flex items-center justify-between px-12 py-6"
            >
              <div class="flex items-baseline gap-4">
                <span class="text-label-lg uppercase opacity-60">{{ $t('display.ticket') }}</span>
                <span class="text-display-lg leading-none text-blue-100">{{ c.number }}</span>
              </div>
              <span class="material-symbols-outlined text-5xl text-blue-400">arrow_forward</span>
              <div class="flex items-baseline gap-4">
                <span class="text-label-lg uppercase opacity-60">{{ $t('display.counter') }}</span>
                <span class="text-display-lg leading-none text-blue-100">{{ c.counter?.label }}</span>
              </div>
            </div>
            <div
              v-if="!secondary.length"
              class="bg-primary-container/40 border border-white/10 rounded-xl flex items-center justify-center text-blue-300/70"
            >
              {{ $t('display.noOtherCalls') }}
            </div>
          </div>
        </div>
      </section>

      <!-- Next-up panel -->
      <aside class="w-[480px] flex flex-col gap-8">
        <div class="bg-white/5 border border-white/10 rounded-xl p-8 flex-grow flex flex-col">
          <div class="flex items-center gap-3 mb-8 border-b border-white/10 pb-6">
            <span class="material-symbols-outlined text-blue-300">history</span>
            <h2 class="text-headline-md uppercase tracking-wide">{{ $t('display.upcoming') }}</h2>
          </div>
          <div class="flex flex-col gap-4 overflow-y-auto">
            <p v-if="!upcoming.length" class="text-blue-300/70 text-center py-8">{{ $t('display.queueEmpty') }}</p>
            <!-- One block per service: a citizen finds their service, then their number's position -->
            <div
              v-for="g in upcoming"
              :key="g.serviceId"
              class="bg-primary-container/30 border border-white/10 rounded-xl p-4"
            >
              <div class="flex items-center justify-between mb-3">
                <span class="flex items-center gap-2 text-blue-50 font-bold uppercase tracking-wide">
                  <span class="material-symbols-outlined text-blue-300 text-xl">{{ g.icon || 'tag' }}</span>
                  {{ loc(g) }}
                </span>
                <span class="text-label-sm text-blue-300 whitespace-nowrap">{{ $t('display.nWaiting', { n: g.waitingCount }) }}</span>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <span
                  v-for="(t, i) in g.tickets"
                  :key="t.id"
                  class="rounded-md font-bold flex items-center gap-1"
                  :class="i === 0
                    ? 'bg-blue-900 text-white px-4 py-1.5 text-headline-md'
                    : 'bg-blue-900/40 text-blue-200 px-3 py-1 text-label-lg'"
                >
                  {{ t.number }}
                  <span v-if="t.priority" class="material-symbols-outlined text-secondary-container text-base" style="font-variation-settings: 'FILL' 1">star</span>
                </span>
                <span v-if="g.waitingCount > g.tickets.length" class="text-blue-300/60 text-label-sm self-center">
                  +{{ g.waitingCount - g.tickets.length }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </main>

    <!-- Ticker -->
    <footer class="bg-secondary h-20 flex items-center overflow-hidden border-t border-white/20 relative z-50 shrink-0">
      <div class="bg-primary-container h-full px-10 flex items-center z-10 border-r border-white/20 shrink-0">
        <span class="material-symbols-outlined text-blue-200 mr-3">info</span>
        <span class="text-label-lg font-bold text-white whitespace-nowrap uppercase">{{ $t('display.infoDelays') }}</span>
      </div>
      <div class="flex-grow flex items-center overflow-hidden">
        <div class="marquee text-headline-md font-medium text-white">{{ tickerText }}</div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.marquee {
  white-space: nowrap;
  display: inline-block;
  padding-left: 100%;
  animation: marquee 30s linear infinite;
}
@keyframes marquee {
  0% {
    transform: translateX(0);
  }
  100% {
    transform: translateX(-100%);
  }
}
.pulse-active {
  animation: pulse 1.2s ease-out infinite;
}
@keyframes pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(167, 200, 255, 0.5);
  }
  70% {
    box-shadow: 0 0 0 28px rgba(167, 200, 255, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(167, 200, 255, 0);
  }
}
</style>
