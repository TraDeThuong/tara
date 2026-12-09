<script setup lang="ts">
import gsap from 'gsap';
import type { ContentStatus } from '@tara/contracts';
import type { CategoryNavItem } from '~/components/ui/CategoryNav.vue';

export type SkillStatusFilter = 'ALL' | ContentStatus;
export type SkillViewMode = 'grid' | 'list';

const props = defineProps<{
  categories: string[];
  counts: { total: number; published: number; draft: number };
}>();

const status = defineModel<SkillStatusFilter>('status', { required: true });
const category = defineModel<string>('category', { required: true });
const search = defineModel<string>('search', { required: true });
const viewMode = defineModel<SkillViewMode>('viewMode', { required: true });

const deckRef = ref<HTMLElement | null>(null);
const viewIndicatorRef = ref<HTMLElement | null>(null);
const searchBoxRef = ref<HTMLElement | null>(null);
const scanBeamRef = ref<HTMLElement | null>(null);
const telemetryStripRef = ref<HTMLElement | null>(null);

const isSearchFocused = ref(false);
let ctx: gsap.Context | null = null;

const statusItems = computed<CategoryNavItem[]>(() => [
  { label: 'All', value: 'ALL', icon: 'i-lucide-layers', badge: props.counts.total },
  { label: 'Published', value: 'PUBLISHED', icon: 'i-lucide-radio', badge: props.counts.published },
  { label: 'Draft', value: 'DRAFT', icon: 'i-lucide-pencil-line', badge: props.counts.draft },
]);

const categoryItems = computed<CategoryNavItem[]>(() => [
  { label: 'All Domains', value: 'ALL', icon: 'i-lucide-globe' },
  ...props.categories.map((cat) => ({ label: cat, value: cat, icon: 'i-lucide-hash' })),
]);

const statusModel = computed({
  get: () => status.value,
  set: (value: string) => {
    status.value = value as SkillStatusFilter;
  },
});

const hasActiveFilters = computed(
  () => status.value !== 'ALL' || category.value !== 'ALL' || search.value.trim().length > 0,
);

const activeFilterCount = computed(() => {
  let count = 0;
  if (status.value !== 'ALL') count++;
  if (category.value !== 'ALL') count++;
  if (search.value.trim().length > 0) count++;
  return count;
});

onMounted(() => {
  if (!deckRef.value) return;

  ctx = gsap.context(() => {
    gsap.from('.deck-row', {
      y: -12,
      opacity: 0,
      duration: 0.5,
      stagger: 0.08,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    });

    if (viewIndicatorRef.value) {
      gsap.set(viewIndicatorRef.value, {
        xPercent: viewMode.value === 'grid' ? 0 : 100,
      });
    }
  }, deckRef.value);

  window.addEventListener('keydown', handleGlobalKeydown);
});

onUnmounted(() => {
  ctx?.revert();
  window.removeEventListener('keydown', handleGlobalKeydown);
});

function handleGlobalKeydown(e: KeyboardEvent) {
  if (
    e.key === '/' &&
    !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName) &&
    !(e.target as HTMLElement)?.isContentEditable
  ) {
    e.preventDefault();
    const input = searchBoxRef.value?.querySelector('input');
    input?.focus();
  }
}

watch(viewMode, (mode) => {
  if (!viewIndicatorRef.value) return;
  gsap.to(viewIndicatorRef.value, {
    xPercent: mode === 'grid' ? 0 : 100,
    duration: 0.42,
    ease: 'elastic.out(1.1, 0.65)',
  });
});

watch(search, (val) => {
  if (!scanBeamRef.value || !val) return;
  gsap.fromTo(
    scanBeamRef.value,
    { xPercent: -100, opacity: 1 },
    { xPercent: 250, opacity: 0, duration: 0.55, ease: 'power2.out' },
  );
});

watch(hasActiveFilters, async (active) => {
  await nextTick();
  if (!telemetryStripRef.value) return;
  if (active) {
    gsap.fromTo(
      telemetryStripRef.value,
      { height: 0, opacity: 0, y: -6 },
      { height: 'auto', opacity: 1, y: 0, duration: 0.35, ease: 'power3.out', clearProps: 'height' },
    );
  }
});

function handleSearchFocus() {
  isSearchFocused.value = true;
  if (searchBoxRef.value) gsap.to(searchBoxRef.value, { scale: 1.015, duration: 0.3, ease: 'power2.out' });
}

function handleSearchBlur() {
  isSearchFocused.value = false;
  if (searchBoxRef.value) gsap.to(searchBoxRef.value, { scale: 1, duration: 0.3, ease: 'power2.out' });
}

function resetAllFilters(e: MouseEvent) {
  const btn = e.currentTarget as HTMLElement;
  gsap.fromTo(btn, { scale: 0.92 }, { scale: 1, duration: 0.35, ease: 'back.out(2)' });
  status.value = 'ALL';
  category.value = 'ALL';
  search.value = '';
}
</script>

<template>
  <div
    ref="deckRef"
    class="relative overflow-hidden rounded-2xl border border-(--glass-border) bg-white/2.5 p-3.5 backdrop-blur-xl sm:p-4"
  >
    <!-- Top deck specular strip using --accent-primary -->
    <div
      class="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-(--accent-primary)/40 to-transparent"
    />

    <!-- 4 corner positioning brackets using --glass-border -->
    <span class="pointer-events-none absolute top-2 left-2 h-2 w-2 border-t border-l border-(--glass-border)" />
    <span class="pointer-events-none absolute top-2 right-2 h-2 w-2 border-t border-r border-(--glass-border)" />
    <span class="pointer-events-none absolute bottom-2 left-2 h-2 w-2 border-b border-l border-(--glass-border)" />
    <span class="pointer-events-none absolute right-2 bottom-2 h-2 w-2 border-r border-b border-(--glass-border)" />

    <div class="relative z-10 space-y-3">
      <!-- ROW 1 -->
      <div class="deck-row flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <UiCategoryNav
          v-model="statusModel"
          :items="statusItems"
          style-variant="crystal-pill"
          aria-label="Filter by status"
        />

        <div class="flex flex-1 items-center justify-end gap-2">
          <!-- Search Box -->
          <div
            ref="searchBoxRef"
            class="relative w-full transition-all duration-300 sm:max-w-xs"
            :class="isSearchFocused ? 'sm:max-w-sm' : ''"
          >
            <div
              class="relative overflow-hidden rounded-xl border bg-black/25 transition-colors duration-300"
              :class="isSearchFocused ? 'border-(--accent-primary)' : 'border-(--glass-border)'"
            >
              <UInput
                v-model="search"
                icon="i-lucide-search"
                placeholder="Filter by skill, stack, tier..."
                size="sm"
                variant="none"
                class="w-full"
                @focus="handleSearchFocus"
                @blur="handleSearchBlur"
              >
                <template #trailing>
                  <UButton
                    v-if="search"
                    color="neutral"
                    variant="link"
                    icon="i-lucide-x"
                    size="xs"
                    aria-label="Clear search"
                    @click="search = ''"
                  />
                  <kbd
                    v-else
                    class="pointer-events-none hidden rounded border border-(--glass-border) bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-(--ink-muted) sm:inline-block"
                  >
                    /
                  </kbd>
                </template>
              </UInput>

              <!-- Laser scan beam along bottom of search input -->
              <div
                ref="scanBeamRef"
                class="pointer-events-none absolute bottom-0 left-0 h-[2px] w-1/3 -translate-x-full bg-gradient-to-r from-transparent via-(--accent-primary) to-transparent opacity-0"
              />
            </div>
          </div>

          <!-- Magnetic View Switcher -->
          <div
            class="relative hidden shrink-0 items-center rounded-lg border border-(--glass-border) bg-(--glass-bg)/40 p-0.5 sm:flex"
            role="group"
            aria-label="Switch layout view"
          >
            <div
              ref="viewIndicatorRef"
              class="pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-md border border-(--accent-primary)/40 bg-white/7"
            />

            <button
              type="button"
              aria-label="Grid view"
              class="relative z-10 flex h-6 w-7 cursor-pointer items-center justify-center rounded-md transition-colors duration-200"
              :class="viewMode === 'grid' ? 'text-(--accent-primary)' : 'text-(--ink-muted) hover:text-(--ink-primary)'"
              @click="viewMode = 'grid'"
            >
              <UIcon name="i-lucide-layout-grid" class="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              aria-label="List view"
              class="relative z-10 flex h-6 w-7 cursor-pointer items-center justify-center rounded-md transition-colors duration-200"
              :class="viewMode === 'list' ? 'text-(--accent-primary)' : 'text-(--ink-muted) hover:text-(--ink-primary)'"
              @click="viewMode = 'list'"
            >
              <UIcon name="i-lucide-list" class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <!-- ROW 2 -->
      <div v-if="categories.length > 0" class="deck-row border-t border-(--glass-border) pt-2.5">
        <UiCategoryNav
          v-model="category"
          :items="categoryItems"
          style-variant="magnetic-rail"
          aria-label="Filter by domain"
        />
      </div>

      <!-- ROW 3: Active Telemetry Strip -->
      <div
        v-if="hasActiveFilters"
        ref="telemetryStripRef"
        class="flex flex-wrap items-center justify-between gap-2 border-t border-(--glass-border) pt-2.5"
      >
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-widest text-(--ink-muted) uppercase">
            <span class="h-1.5 w-1.5 animate-ping rounded-full bg-(--accent-primary)" />
            Active Matrix ({{ activeFilterCount }}):
          </span>

          <span
            v-if="status !== 'ALL'"
            class="inline-flex items-center gap-1 rounded border border-(--glass-border) bg-white/5 px-2 py-0.5 font-mono text-[10px] text-(--ink-primary)"
          >
            STATUS: <strong class="text-(--accent-primary)">{{ status }}</strong>
            <button type="button" class="ml-0.5 cursor-pointer opacity-70 hover:opacity-100" @click="status = 'ALL'">
              ×
            </button>
          </span>

          <span
            v-if="category !== 'ALL'"
            class="inline-flex items-center gap-1 rounded border border-(--glass-border) bg-white/5 px-2 py-0.5 font-mono text-[10px] text-(--ink-primary)"
          >
            DOMAIN: <strong class="text-(--accent-primary)">{{ category }}</strong>
            <button type="button" class="ml-0.5 cursor-pointer opacity-70 hover:opacity-100" @click="category = 'ALL'">
              ×
            </button>
          </span>

          <span
            v-if="search.trim()"
            class="inline-flex items-center gap-1 rounded border border-(--glass-border) bg-white/5 px-2 py-0.5 font-mono text-[10px] text-(--ink-primary)"
          >
            QUERY: <strong class="text-(--accent-primary)">"{{ search.trim() }}"</strong>
            <button type="button" class="ml-0.5 cursor-pointer opacity-70 hover:opacity-100" @click="search = ''">
              ×
            </button>
          </span>
        </div>

        <UButton
          size="xs"
          variant="ghost"
          color="neutral"
          icon="i-lucide-rotate-ccw"
          class="font-mono text-[10px]"
          @click="resetAllFilters"
        >
          Reset
        </UButton>
      </div>
    </div>
  </div>
</template>