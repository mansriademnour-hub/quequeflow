<script setup lang="ts">
definePageMeta({ layout: false })
const { t } = useI18n()
const { login } = useAuth()
const route = useRoute()
const username = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)

const home = (role: string) => (role === 'admin' ? '/admin' : role === 'supervisor' ? '/supervisor' : '/agent')

async function submit() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const u = await login(username.value, password.value)
    const dest = (route.query.redirect as string) || home(u!.role)
    await navigateTo(dest)
  } catch {
    error.value = t('login.invalid')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="min-h-screen bg-primary flex items-center justify-center p-4">
    <div class="bg-white rounded-xl shadow-2xl w-full max-w-md p-8">
      <div class="flex items-center gap-3 mb-8">
        <span class="material-symbols-outlined text-4xl text-primary">account_balance</span>
        <div class="flex-grow">
          <h1 class="text-headline-md font-bold text-primary">{{ $t('common.appName') }}</h1>
          <p class="text-label-sm text-on-surface-variant">{{ $t('login.portal') }}</p>
        </div>
        <LocaleSwitcher />
      </div>

      <p v-if="route.query.denied" class="mb-4 text-sm text-error font-semibold">
        {{ $t('login.denied') }}
      </p>

      <form class="space-y-4" @submit.prevent="submit">
        <label class="flex flex-col text-label-sm text-slate-500 uppercase">{{ $t('login.username') }}
          <input v-model="username" autocomplete="username" class="mt-1 rounded-lg border-2 border-outline-variant px-3 py-2 focus:border-primary outline-none" />
        </label>
        <label class="flex flex-col text-label-sm text-slate-500 uppercase">{{ $t('login.password') }}
          <input v-model="password" type="password" autocomplete="current-password" class="mt-1 rounded-lg border-2 border-outline-variant px-3 py-2 focus:border-primary outline-none" />
        </label>
        <p v-if="error" class="text-error text-sm font-semibold">{{ error }}</p>
        <button :disabled="busy" class="w-full bg-primary text-white py-3 rounded-lg font-bold hover:bg-primary-container disabled:opacity-50">
          {{ $t('login.signIn') }}
        </button>
      </form>

      <div class="mt-6 pt-4 border-t border-slate-100 text-xs text-slate-500">
        <p class="font-bold uppercase tracking-wide mb-1">{{ $t('login.demoAccounts', { pw: 'demo' }) }}</p>
        <i18n-t keypath="login.demoLine" tag="p" scope="global">
          <template #admin><code>admin</code></template>
          <template #supervisor><code>superviseur</code></template>
          <template #agent><code>agent1</code></template>
        </i18n-t>
      </div>

      <NuxtLink to="/" class="mt-6 inline-flex items-center gap-1 text-sm text-on-surface-variant hover:text-primary">
        <span class="material-symbols-outlined text-base">arrow_back</span> {{ $t('common.backHome') }}
      </NuxtLink>
    </div>
  </div>
</template>
