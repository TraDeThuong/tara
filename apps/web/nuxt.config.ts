// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  modules: ['@nuxt/ui'],
  css: ['~/assets/css/main.css'],
  build: {
    transpile: ['@tara/contracts', 'zod', 'echarts', 'vue-echarts', 'zrender'],
  },
  nitro: {
    externals: {
      inline: ['@tara/contracts', 'zod', 'tslib', 'echarts', 'vue-echarts', 'zrender'],
    },
  },
  colorMode: {
    preference: 'light',
    fallback: 'light',
    classSuffix: '',
    storageKey: 'tara-color-mode',
  },
  routeRules: {
    '/admin/**': {
      headers: {
        'x-robots-tag': 'noindex, nofollow',
      },
    },
    '/design-system/**': {
      headers: {
        'x-robots-tag': 'noindex, nofollow',
      },
    },
  },
  runtimeConfig: {
    // Optional internal SSR URL (overridden by NUXT_API_BASE at runtime, e.g. http://api:4000)
    apiBase: '',
    public: {
      // Browser & default SSR base URL (overridden by NUXT_PUBLIC_API_BASE; can be '' or '/' behind same-origin Nginx)
      apiBase: 'http://localhost:4000',
    },
  },
});
