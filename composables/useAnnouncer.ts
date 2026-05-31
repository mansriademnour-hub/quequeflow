// Audio call announcer for the public display: a short chime + spoken French
// call ("Ticket P 0 4 2, guichet 3") via the Web Speech API. Browser-only —
// every method is a no-op during SSR. Sound on/off persists in localStorage.
//
// Autoplay note: browsers suspend audio/speech until the first user gesture, so
// the sound toggle (a click) is what unlocks playback for the rest of the session.

const STORAGE_KEY = 'qf-sound'

// Module-level so the chime context is shared across calls (one per tab).
let audioCtx: AudioContext | null = null

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    audioCtx = new Ctor()
  }
  if (audioCtx.state === 'suspended') void audioCtx.resume()
  return audioCtx
}

// Two-tone "ding-dong" attention chime.
function playChime() {
  const ctx = ensureContext()
  if (!ctx) return
  const now = ctx.currentTime
  const tones = [
    { freq: 880, start: 0, dur: 0.18 },
    { freq: 1174.66, start: 0.16, dur: 0.32 }
  ]
  for (const t of tones) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.value = t.freq
    gain.gain.setValueAtTime(0.0001, now + t.start)
    gain.gain.exponentialRampToValueAtTime(0.25, now + t.start + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + t.start + t.dur)
    osc.connect(gain).connect(ctx.destination)
    osc.start(now + t.start)
    osc.stop(now + t.start + t.dur + 0.02)
  }
}

// "P042" + "03" → "Ticket P, 0 4 2, guichet 3" (digits spoken individually so
// the synth doesn't say "cent quarante-deux").
function buildSpeech(number: string, counterLabel: string | null | undefined): string {
  const letters = (number.match(/^[A-Za-z]+/)?.[0] ?? '').split('').join(' ')
  const digits = number.replace(/^[A-Za-z]+/, '').split('').join(' ')
  const guichet = counterLabel ? String(parseInt(counterLabel, 10) || counterLabel) : ''
  const num = [letters, digits].filter(Boolean).join(', ')
  return guichet ? `Ticket ${num}, guichet ${guichet}` : `Ticket ${num}`
}

function speak(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  // Cancel any queued utterance so rapid calls don't pile up.
  window.speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'fr-FR'
  u.rate = 0.95
  u.pitch = 1
  window.speechSynthesis.speak(u)
}

export function useAnnouncer() {
  const enabled = ref(true)

  function load() {
    if (typeof window === 'undefined') return
    const v = window.localStorage.getItem(STORAGE_KEY)
    enabled.value = v === null ? true : v === '1'
  }

  function toggle() {
    enabled.value = !enabled.value
    if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, enabled.value ? '1' : '0')
    // A toggle is a user gesture — use it to unlock the audio context, and give
    // immediate feedback when turning sound on.
    if (enabled.value) {
      ensureContext()
      playChime()
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
  }

  // Chime + spoken call. Silent when muted.
  function announce(number: string, counterLabel: string | null | undefined) {
    if (!enabled.value) return
    playChime()
    // Delay speech until just after the chime tail.
    setTimeout(() => speak(buildSpeech(number, counterLabel)), 520)
  }

  return { enabled, load, toggle, announce }
}
