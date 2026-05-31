// QueueFlow — Nuxt 3 config
export default defineNuxtConfig({
  compatibilityDate: '2024-11-01',
  devtools: { enabled: false }, // keep light on CPU-limited dev box
  devServer: { port: 4500 }, // QueueFlow runs on :4500 (socket.io on :4501)
  modules: ['@nuxtjs/tailwindcss', '@pinia/nuxt', '@nuxtjs/i18n'],
  i18n: {
    // Single-establishment demo: switch language in place, never prefix the URL.
    strategy: 'no_prefix',
    defaultLocale: 'fr',
    locales: [
      { code: 'fr', name: 'Français', language: 'fr-FR', file: 'fr.json' },
      { code: 'en', name: 'English', language: 'en-US', file: 'en.json' },
      { code: 'ar', name: 'العربية', language: 'ar', file: 'ar.json', dir: 'rtl' }
    ],
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'qf_lang',
      redirectOn: 'root',
      fallbackLocale: 'fr'
    }
  },
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    // Secret for signing session cookies (override via NUXT_SESSION_SECRET in prod).
    sessionSecret: process.env.NUXT_SESSION_SECRET || 'queueflow-dev-secret-change-me',
    // Port of the in-process Socket.io real-time server (client reads the public value).
    public: {
      socketPort: 4501
    }
  },
  app: {
    head: {
      title: 'QueueFlow — Gestion des Files',
      htmlAttrs: { lang: 'fr' },
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' }
      ],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Public+Sans:wght@400;500;600;700&display=swap'
        },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200'
        }
      ]
    }
  }
})
