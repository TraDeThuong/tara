import tailwindcss from '@tailwindcss/vite';

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  css: ['~/assets/css/main.css'],
  vite: {
    plugins: [tailwindcss()],
  },
  runtimeConfig: {
    // Optional internal SSR URL (overridden by NUXT_API_BASE at runtime)
    apiBase: '',
    public: {
      // Browser & default SSR base URL (overridden by NUXT_PUBLIC_API_BASE)
      apiBase: 'http://localhost:4000',
    },
  },
});
