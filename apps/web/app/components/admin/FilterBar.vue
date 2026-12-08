<script setup lang="ts">
import gsap from 'gsap';
import type { CategoryNavItem } from '~/components/ui/CategoryNav.vue';
import type { ContentStatusFilter } from '~/composables/useContentFilters';

/**
 * Shared filter deck for admin CMS lists (same look as the Skills filter bar).
 *   Row 1: status pills (crystal-pill, with counts) · search box · `#meta` slot
 *   Row 2: secondary rail (magnetic-rail), e.g. timeline / validity / entity type
 *   Row 3: active-filter chips + Reset
 * Every part is optional: omit `counts` to hide status, `railItems` to hide the rail,
 * set `searchable=false` to hide search. Rail items must include an `ALL` value.
 */
const props = withDefaults(
  defineProps<{
    counts?: { total: number; published: number; draft: number };
    railItems?: CategoryNavItem[];
    /** Chip label for the active rail filter (e.g. 'TIMELINE'). */
    railLabel?: string;
    railAriaLabel?: string;
    searchable?: boolean;
    searchPlaceholder?: string;
  }>(),
  {
    counts: undefined,
    railItems: () => [],
    railLabel: 'FILTER',
    railAriaLabel: 'Secondary filter',
    searchable: true,
    searchPlaceholder: 'Search...',
  },
);

const status = defineModel<ContentStatusFilter>('status', { default: 'ALL' });
const rail = defineModel<string>('rail', { default: 'ALL' });
const search = defineModel<string>('search', { default: '' });

const deckRef = ref<HTMLElement | null>(null);
const searchBoxRef = ref<HTMLElement | null>(null);
const scanBeamRef = ref<HTMLElement | null>(null);
const telemetryStripRef = ref<HTMLElement | null>(null);

const isSearchFocused = ref(false);
let ctx: gsap.Context | null = null;

const statusItems = computed<CategoryNavItem[]>(() =>
  props.counts
    ? [
        { label: 'All', value: 'ALL', icon: 'i-lucide-layers', badge: props.counts.total },
        { label: 'Published', value: 'PUBLISHED', icon: 'i-lucide-radio', badge: props.counts.published },
        { label: 'Draft', value: 'DRAFT', icon: 'i-lucide-pencil-line', badge: props.counts.draft },
      ]
    : [],
);

const statusModel = computed({
  get: () => status.value,
  set: (value: string) => {
    status.value = value as ContentStatusFilter;
  },
});

const railActiveLabel = computed(
  () => props.railItems.find((item) => item.value === rail.value)?.label ?? rail.value,
);

const hasActiveFilters = computed(
  () => status.value !== 'ALL' || rail.value !== 'ALL' || search.value.trim().length > 0,
);

const activeFilterCount = computed(
  () => Number(status.value !== 'ALL') + Number(rail.value !== 'ALL') + Number(search.value.trim().length > 0),
);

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
  }, deckRef.value);
  if (props.searchable) window.addEventListener('keydown', handleGlobalKeydown);
});

onUnmounted(() => {
  ctx?.revert();
  window.removeEventListener('keydown', handleGlobalKeydown);
});

// "/" focuses the search box (ignored while typing in another field).
function handleGlobalKeydown(e: KeyboardEvent) {
  const target = e.target as HTMLElement | null;
  if (e.key !== '/' || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target?.tagName ?? '') || target?.isContentEditable) {
    return;
  }
  e.preventDefault();
  searchBoxRef.value?.querySelector('input')?.focus();
}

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
  if (!active || !telemetryStripRef.value) return;
  gsap.fromTo(
    telemetryStripRef.value,
    { height: 0, opacity: 0, y: -6 },
    { height: 'auto', opacity: 1, y: 0, duration: 0.35, ease: 'power3.out', clearProps: 'height' },
  );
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
  gsap.fromTo(e.currentTarget as HTMLElement, { scale: 0.92 }, { scale: 1, duration: 0.35, ease: 'back.out(2)' });
  status.value = 'ALL';
  rail.value = 'ALL';
  search.value = '';
}
</script>

<template>
  <div
    ref="deckRef"
    class="relative overflow-hidden rounded-2xl border border-(--glass-border) bg-white/2.5 p-3.5 backdrop-blur-xl sm:p-4"
  >
    <!-- Top reflective edge -->
    <div
      class="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-(--accent-primary)/40 to-transparent"
    />

    <!-- Corner brackets -->
    <span class="pointer-events-none absolute top-2 left-2 h-2 w-2 border-t border-l border-(--glass-border)" />
    <span class="pointer-events-none absolute top-2 right-2 h-2 w-2 border-t border-r border-(--glass-border)" />
    <span class="pointer-events-none absolute bottom-2 left-2 h-2 w-2 border-b border-l border-(--glass-border)" />
    <span class="pointer-events-none absolute right-2 bottom-2 h-2 w-2 border-r border-b border-(--glass-border)" />

    <div class="relative z-10 space-y-3">
      <!-- ROW 1: status · search · meta -->
      <div
        v-if="counts || searchable || $slots.meta"
        class="deck-row flex flex-col justify-between gap-3 md:flex-row md:items-center"
      >
        <UiCategoryNav
          v-if="counts"
          v-model="statusModel"
          :items="statusItems"
          style-variant="crystal-pill"
          aria-label="Filter by status"
        />

        <div class="flex flex-1 items-center justify-end gap-3">
          <div
            v-if="searchable"
            ref="searchBoxRef"
            class="relative w-full transition-all duration-300 sm:max-w-xs"
            :class="isSearchFocused ? 'sm:max-w-sm' : ''"
          >
            <div
              class="relative overflow-hidden rounded-xl border bg-(--glass-bg)/60 transition-colors duration-300"
              :class="isSearchFocused ? 'border-(--accent-primary)' : 'border-(--glass-border)'"
            >
              <UInput
                v-model="search"
                icon="i-lucide-search"
                :placeholder="searchPlaceholder"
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

              <!-- Scan beam under the search box -->
              <div
                ref="scanBeamRef"
                class="pointer-events-none absolute bottom-0 left-0 h-[2px] w-1/3 -translate-x-full bg-gradient-to-r from-transparent via-(--accent-primary) to-transparent opacity-0"
              />
            </div>
          </div>

          <slot name="meta" />
        </div>
      </div>

      <!-- ROW 2: secondary rail -->
      <div
        v-if="railItems.length > 1"
        class="deck-row"
        :class="counts || searchable || $slots.meta ? 'border-t border-(--glass-border) pt-2.5' : ''"
      >
        <UiCategoryNav v-model="rail" :items="railItems" style-variant="magnetic-rail" :aria-label="railAriaLabel" />
      </div>

      <!-- ROW 3: active filter chips -->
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
            <button
              type="button"
              class="ml-0.5 cursor-pointer opacity-70 hover:opacity-100"
              aria-label="Clear status filter"
              @click="status = 'ALL'"
            >
              ×
            </button>
          </span>

          <span
            v-if="rail !== 'ALL'"
            class="inline-flex items-center gap-1 rounded border border-(--glass-border) bg-white/5 px-2 py-0.5 font-mono text-[10px] text-(--ink-primary)"
          >
            {{ railLabel }}: <strong class="text-(--accent-primary)">{{ railActiveLabel }}</strong>
            <button
              type="button"
              class="ml-0.5 cursor-pointer opacity-70 hover:opacity-100"
              :aria-label="`Clear ${railLabel.toLowerCase()} filter`"
              @click="rail = 'ALL'"
            >
              ×
            </button>
          </span>

          <span
            v-if="search.trim()"
            class="inline-flex items-center gap-1 rounded border border-(--glass-border) bg-white/5 px-2 py-0.5 font-mono text-[10px] text-(--ink-primary)"
          >
            QUERY: <strong class="text-(--accent-primary)">"{{ search.trim() }}"</strong>
            <button
              type="button"
              class="ml-0.5 cursor-pointer opacity-70 hover:opacity-100"
              aria-label="Clear search"
              @click="search = ''"
            >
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
