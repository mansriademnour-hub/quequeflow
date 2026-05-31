<script setup lang="ts">
// Borne Tactile — self-service kiosk. Ported from the Stitch mockup,
// driven by the real /api/services + /api/tickets backend.
definePageMeta({ layout: false })

type Step = 'welcome' | 'services' | 'priority' | 'confirmation'
interface Service {
  id: number
  code: string
  name: string
  nameEn: string | null
  nameAr: string | null
  description: string | null
  descriptionEn: string | null
  descriptionAr: string | null
  icon: string | null
  estDurationMin: number
}
interface TicketResult {
  ticket: { number: string }
  peopleAhead: number
  estimatedWaitMin: number
}

const { t, locale } = useI18n()
const { loc } = useLocalized()
const { data: services } = await useFetch<Service[]>('/api/services')
const { data: announcements } = await useFetch<{ id: number; message: string; messageEn: string | null; messageAr: string | null }[]>('/api/announcements')

const step = ref<Step>('welcome')
const selectedService = ref<Service | null>(null)
const result = ref<TicketResult | null>(null)
const submitting = ref(false)
const errorMsg = ref('')

let resetTimer: ReturnType<typeof setTimeout> | undefined

function selectService(s: Service) {
  selectedService.value = s
  step.value = 'priority'
}

async function takeTicket(priority: boolean) {
  if (!selectedService.value || submitting.value) return
  submitting.value = true
  errorMsg.value = ''
  try {
    result.value = await $fetch<TicketResult>('/api/tickets', {
      method: 'POST',
      body: { serviceId: selectedService.value.id, priority }
    })
    step.value = 'confirmation'
    resetTimer = setTimeout(reset, 15000) // auto-return for the next citizen
  } catch {
    errorMsg.value = t('kiosk.error')
  } finally {
    submitting.value = false
  }
}

function reset() {
  clearTimeout(resetTimer)
  step.value = 'welcome'
  selectedService.value = null
  result.value = null
  errorMsg.value = ''
}

// Simulate the paper ticket the kiosk would print (browser print dialog +
// dedicated print stylesheet below).
function printTicket() {
  if (typeof window !== 'undefined') window.print()
}

// Live clock
const now = ref(new Date())
let clock: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  clock = setInterval(() => (now.value = new Date()), 1000)
})
onBeforeUnmount(() => {
  clearInterval(clock)
  clearTimeout(resetTimer)
})
const dateStr = computed(() =>
  now.value.toLocaleDateString(locale.value, { weekday: 'long', day: 'numeric', month: 'long' })
)
const timeStr = computed(() =>
  now.value.toLocaleTimeString(locale.value, { hour: '2-digit', minute: '2-digit' })
)
</script>

<template>
  <div
    class="bg-background text-on-background min-h-screen flex flex-col select-none"
    style="overscroll-behavior-y: contain"
  >
    <!-- Header -->
    <header
      class="bg-white flex justify-between items-center px-8 h-16 w-full border-b border-slate-200 fixed top-0 z-50 print:hidden"
    >
      <div class="text-lg font-bold text-primary border-l-4 border-primary pl-3">{{ $t('common.appName') }}</div>
      <div class="flex items-center gap-6 text-on-surface-variant text-label-lg">
        <span>{{ dateStr }}</span>
        <span class="font-bold text-primary">{{ timeStr }}</span>
        <LocaleSwitcher />
      </div>
    </header>

    <main class="flex-1 flex flex-col mt-16 pb-28 print:hidden">
      <div class="flex-1 max-w-5xl mx-auto w-full px-10 flex flex-col justify-center py-12">
        <!-- STEP 1: WELCOME -->
        <section v-if="step === 'welcome'" class="text-center space-y-12">
          <div class="space-y-4">
            <h1 class="text-display-lg text-primary tracking-tight">{{ $t('kiosk.welcomeTitle') }}</h1>
            <p class="text-body-lg text-on-surface-variant max-w-2xl mx-auto">
              {{ $t('kiosk.welcomeText') }}
            </p>
          </div>
          <div class="relative group">
            <button
              class="bg-primary hover:bg-primary-container text-white w-full max-w-md mx-auto aspect-square rounded-full shadow-2xl flex flex-col items-center justify-center gap-6 transition-transform active:scale-95 duration-150 border-8 border-primary-fixed"
              @click="step = 'services'"
            >
              <span class="material-symbols-outlined text-8xl">confirmation_number</span>
              <span class="text-headline-lg uppercase tracking-widest">{{ $t('kiosk.takeTicket') }}</span>
            </button>
            <div
              class="absolute -z-10 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[110%] h-[110%] bg-primary-fixed opacity-20 blur-3xl rounded-full"
            />
          </div>
        </section>

        <!-- STEP 2: SERVICE SELECTION -->
        <section v-else-if="step === 'services'" class="space-y-8">
          <div class="flex items-center gap-4 mb-4">
            <button
              class="h-touch w-touch rounded-full flex items-center justify-center bg-surface-container hover:bg-surface-variant transition-colors"
              @click="step = 'welcome'"
            >
              <span class="material-symbols-outlined text-primary">arrow_back</span>
            </button>
            <h2 class="text-headline-lg text-primary">{{ $t('kiosk.chooseService') }}</h2>
          </div>
          <div class="grid grid-cols-2 gap-4">
            <button
              v-for="s in services"
              :key="s.id"
              class="flex flex-col items-start p-8 bg-white border-2 border-outline-variant rounded-xl hover:border-primary hover:bg-primary-fixed transition-all active:scale-95 min-h-[160px]"
              @click="selectService(s)"
            >
              <span class="material-symbols-outlined text-4xl text-primary mb-4">{{ s.icon }}</span>
              <div class="text-left">
                <h3 class="text-headline-md text-primary">{{ loc(s) }}</h3>
                <p class="text-body-md text-on-surface-variant">{{ loc(s, 'description') }}</p>
              </div>
            </button>
          </div>
        </section>

        <!-- STEP 3: PRIORITY -->
        <section v-else-if="step === 'priority'" class="space-y-12">
          <div class="text-center">
            <h2 class="text-headline-lg text-primary mb-2">{{ $t('kiosk.chooseMode') }}</h2>
            <p class="text-body-lg text-on-surface-variant">
              {{ $t('kiosk.serviceSelected') }}
              <span class="font-bold text-secondary">{{ loc(selectedService) }}</span>
              — {{ $t('kiosk.priorityNote') }}
            </p>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            <button
              :disabled="submitting"
              class="flex flex-col items-center justify-center p-12 bg-white border-2 border-outline-variant rounded-xl hover:border-primary transition-all active:scale-95 disabled:opacity-50"
              @click="takeTicket(false)"
            >
              <span class="material-symbols-outlined text-6xl text-primary mb-6">person</span>
              <span class="text-headline-md text-primary">{{ $t('kiosk.standard') }}</span>
            </button>
            <button
              :disabled="submitting"
              class="flex flex-col items-center justify-center p-12 bg-white border-2 border-secondary-container rounded-xl hover:bg-secondary-fixed transition-all active:scale-95 relative overflow-hidden disabled:opacity-50"
              @click="takeTicket(true)"
            >
              <div
                class="absolute top-4 right-4 bg-secondary text-white px-3 py-1 rounded-full text-label-sm uppercase"
              >
                {{ $t('kiosk.priority') }}
              </div>
              <div class="flex gap-4 mb-6">
                <span class="material-symbols-outlined text-6xl text-secondary">accessible</span>
                <span class="material-symbols-outlined text-6xl text-secondary">pregnant_woman</span>
              </div>
              <span class="text-headline-md text-secondary">{{ $t('kiosk.priorityAccess') }}</span>
            </button>
          </div>
          <p v-if="errorMsg" class="text-center text-error font-semibold">{{ errorMsg }}</p>
          <div class="flex justify-center">
            <button
              class="text-on-surface-variant hover:text-primary text-label-lg flex items-center gap-2"
              @click="step = 'services'"
            >
              <span class="material-symbols-outlined">arrow_back</span> {{ $t('kiosk.backToServices') }}
            </button>
          </div>
        </section>

        <!-- STEP 4: CONFIRMATION -->
        <section v-else-if="step === 'confirmation' && result">
          <div
            class="bg-white border border-slate-200 rounded-xl p-12 shadow-2xl max-w-2xl mx-auto text-center space-y-8"
          >
            <div class="h-24 w-24 bg-green-100 rounded-full flex items-center justify-center mx-auto">
              <span class="material-symbols-outlined text-5xl text-green-600">check_circle</span>
            </div>
            <div>
              <p class="text-label-lg text-on-surface-variant uppercase tracking-widest mb-2">{{ $t('kiosk.yourTicket') }}</p>
              <div
                class="text-display-xl text-primary leading-none py-4 border-y-2 border-slate-100 mb-6"
              >
                {{ result.ticket.number }}
              </div>
            </div>
            <div class="grid grid-cols-2 gap-4">
              <div class="bg-surface-container-low p-4 rounded-lg">
                <span class="material-symbols-outlined text-primary mb-2">schedule</span>
                <p class="text-label-sm text-on-surface-variant">{{ $t('kiosk.estWait') }}</p>
                <p class="text-headline-md text-primary">{{ result.estimatedWaitMin }} {{ $t('common.min') }}</p>
              </div>
              <div class="bg-surface-container-low p-4 rounded-lg">
                <span class="material-symbols-outlined text-primary mb-2">group</span>
                <p class="text-label-sm text-on-surface-variant">{{ $t('kiosk.peopleAhead') }}</p>
                <p class="text-headline-md text-primary">{{ result.peopleAhead }}</p>
              </div>
            </div>
            <p class="text-body-md text-on-surface-variant pt-4">
              {{ $t('kiosk.waitInRoom') }}<br />{{ $t('kiosk.shownOnScreens') }}
            </p>
            <div class="flex flex-col sm:flex-row gap-3">
              <button
                class="flex-1 flex items-center justify-center gap-2 border-2 border-primary text-primary py-5 px-8 rounded-full text-headline-md hover:bg-primary-fixed transition-colors"
                @click="printTicket"
              >
                <span class="material-symbols-outlined">print</span> {{ $t('kiosk.print') }}
              </button>
              <button
                class="flex-1 bg-primary text-white py-5 px-8 rounded-full text-headline-md hover:bg-primary-container transition-colors"
                @click="reset"
              >
                {{ $t('kiosk.finish') }}
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>

    <!-- Ticker -->
    <div class="fixed bottom-14 left-0 w-full bg-secondary-container py-2 overflow-hidden z-40 print:hidden">
      <div class="flex whitespace-nowrap gap-12 animate-marquee">
        <div
          v-for="a in [...(announcements || []), ...(announcements || [])]"
          :key="a.id + Math.random()"
          class="flex items-center gap-2 text-on-secondary-container text-label-lg"
        >
          <span class="material-symbols-outlined text-sm">info</span>{{ loc(a, 'message') }}
        </div>
      </div>
    </div>

    <!-- Footer -->
    <footer
      class="fixed bottom-0 w-full z-50 flex justify-between items-center px-10 py-4 bg-primary text-white text-xs tracking-wide print:hidden"
    >
      <div class="flex items-center gap-4">
        <span class="font-bold uppercase">{{ $t('kiosk.footerAdmin') }}</span>
        <span class="text-blue-100/80">{{ $t('kiosk.footerMinistry') }}</span>
      </div>
      <div class="flex gap-6 text-blue-100/80">
        <a href="#">{{ $t('kiosk.footerLegal') }}</a>
        <a href="#">{{ $t('kiosk.footerAccessibility') }}</a>
        <a href="#">{{ $t('kiosk.footerContact') }}</a>
      </div>
    </footer>

    <!-- Print-only paper ticket (visible only in the print dialog) -->
    <div v-if="result" class="print-ticket">
      <div class="pt-name">{{ $t('kiosk.footerAdmin').toUpperCase() }}</div>
      <div class="pt-sub">{{ $t('kiosk.ticketSlip') }}</div>
      <div class="pt-rule" />
      <div class="pt-label">{{ $t('kiosk.yourTicket') }}</div>
      <div class="pt-number">{{ result.ticket.number }}</div>
      <div class="pt-service">{{ loc(selectedService) }}</div>
      <div class="pt-rule" />
      <div class="pt-row"><span>{{ $t('kiosk.dateLabel') }}</span><span>{{ dateStr }}</span></div>
      <div class="pt-row"><span>{{ $t('kiosk.timeLabel') }}</span><span>{{ timeStr }}</span></div>
      <div class="pt-row"><span>{{ $t('kiosk.peopleAhead') }}</span><span>{{ result.peopleAhead }}</span></div>
      <div class="pt-row"><span>{{ $t('kiosk.estWait') }}</span><span>{{ result.estimatedWaitMin }} {{ $t('common.min') }}</span></div>
      <div class="pt-rule" />
      <div class="pt-foot">{{ $t('kiosk.keepTicket') }}</div>
    </div>
  </div>
</template>

<style scoped>
@keyframes marquee {
  0% {
    transform: translateX(0);
  }
  100% {
    transform: translateX(-50%);
  }
}
.animate-marquee {
  display: flex;
  width: fit-content;
  animation: marquee 30s linear infinite;
}

/* Print-only paper ticket (a receipt-style slip). Hidden on screen; the live UI
   carries `print:hidden`, so only this prints. */
.print-ticket {
  display: none;
}
@media print {
  .print-ticket {
    display: block;
    width: 100%;
    max-width: 320px;
    margin: 0 auto;
    padding: 24px 16px;
    text-align: center;
    font-family: 'Public Sans', system-ui, sans-serif;
    color: #000;
  }
  .pt-name {
    font-weight: 800;
    letter-spacing: 0.15em;
    font-size: 14px;
  }
  .pt-sub {
    font-size: 10px;
    color: #333;
    margin-top: 2px;
  }
  .pt-label {
    font-size: 11px;
    letter-spacing: 0.2em;
    margin-top: 8px;
  }
  .pt-number {
    font-size: 56px;
    font-weight: 800;
    line-height: 1;
    margin: 4px 0;
  }
  .pt-service {
    font-size: 14px;
    font-weight: 600;
  }
  .pt-rule {
    border-top: 1px dashed #000;
    margin: 12px 0;
  }
  .pt-row {
    display: flex;
    justify-content: space-between;
    font-size: 12px;
    padding: 2px 0;
  }
  .pt-foot {
    font-size: 10px;
    color: #333;
    margin-top: 8px;
  }
}
</style>
