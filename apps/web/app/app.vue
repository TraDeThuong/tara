<script setup lang="ts">
const api = useApi();

const {
  data: health,
  error,
  status,
  refresh,
} = await useAsyncData('api-health', () => api.checkHealth());
</script>

<template>
  <main class="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
    <section class="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-xl">
      <p class="text-xs font-semibold uppercase tracking-widest text-emerald-400">
        TARA · Stage 2 Local Stack
      </p>
      <h1 class="mt-2 text-2xl font-bold tracking-tight text-white">
        Web → API → PostgreSQL
      </h1>
      <p class="mt-1 text-sm text-slate-400">
        API Base: <code class="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200">{{ api.baseURL }}</code>
      </p>

      <div class="mt-5 rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-sm">
        <div v-if="status === 'pending'" class="text-slate-400">
          Checking API &amp; database connectivity...
        </div>
        <div v-else-if="error" class="space-y-1 text-rose-400">
          <p class="font-medium">Connection check failed</p>
          <p class="text-xs text-rose-300/90">{{ error.message }}</p>
        </div>
        <div v-else-if="health" class="space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-slate-400">Service</span>
            <span class="font-mono text-slate-200">{{ health.service }}</span>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-slate-400">API Status</span>
            <span class="font-semibold text-emerald-400">{{ health.status }}</span>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-slate-400">Database</span>
            <span class="font-semibold text-emerald-400">{{ health.database }}</span>
          </div>
        </div>
      </div>

      <button
        type="button"
        class="mt-4 inline-flex items-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 cursor-pointer"
        @click="refresh()"
      >
        Re-check /health
      </button>
    </section>
  </main>
</template>
