<script setup lang="ts">
import { computed, onUnmounted, ref } from "vue";
import { gsap } from "gsap";

/** List of external social profile links. Renders nothing when there are no links. */
const props = defineProps<{
  links?: Record<string, string> | null;
}>();

const KNOWN_LABELS: Record<string, string> = {
  github: "GitHub",
  linkedin: "LinkedIn",
  gitlab: "GitLab",
  youtube: "YouTube",
  x: "X",
  twitter: "X",
  dribbble: "Dribbble",
  behance: "Behance",
  instagram: "Instagram",
  facebook: "Facebook",
  threads: "Threads",
};

function formatLabel(key: string): string {
  const known = KNOWN_LABELS[key.trim().toLowerCase()];
  return known ?? key.charAt(0).toUpperCase() + key.slice(1);
}

function formatHost(url: string): string {
  try {
    const { hostname, pathname } = new URL(url);
    return `${hostname.replace(/^www\./, "")}${pathname.replace(/\/$/, "")}`;
  } catch {
    return url;
  }
}

const entries = computed(() =>
  Object.entries(props.links ?? {})
    .filter(([label, url]) => Boolean(label.trim() && url.trim()))
    .map(([key, url], idx) => ({
      key,
      url,
      label: formatLabel(key),
      host: formatHost(url),
      index: String(idx + 1).padStart(2, "0"),
    }))
);

const hoveredKey = ref<string | null>(null);
const arrowRefs = ref<Record<string, HTMLElement>>({});

// Subtle magnetic effect for the arrow icon container when hovering the row
const handleItemMouseMove = (e: MouseEvent, key: string) => {
  const arrowEl = arrowRefs.value[key];
  if (!arrowEl) return;

  const rect = arrowEl.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;

  // Clamp magnetic pull within +-5px to keep it subtle and refined
  const deltaX = gsap.utils.clamp(-5, 5, (e.clientX - centerX) * 0.22);
  const deltaY = gsap.utils.clamp(-5, 5, (e.clientY - centerY) * 0.22);

  gsap.to(arrowEl, {
    x: deltaX,
    y: deltaY,
    duration: 0.35,
    ease: "power2.out",
    overwrite: "auto",
  });
};

const handleItemMouseLeave = (key: string) => {
  hoveredKey.value = null;
  const arrowEl = arrowRefs.value[key];
  if (!arrowEl) return;

  gsap.to(arrowEl, {
    x: 0,
    y: 0,
    duration: 0.6,
    ease: "elastic.out(1, 0.45)",
    overwrite: "auto",
  });
};

onUnmounted(() => {
  Object.values(arrowRefs.value).forEach((el) => gsap.killTweensOf(el));
});
</script>

<template>
  <ul
    v-if="entries.length > 0"
    class="divide-y divide-(--glass-border)"
    @mouseleave="hoveredKey = null"
  >
    <li
      v-for="entry in entries"
      :key="entry.key"
      class="transition-opacity duration-300"
      :class="hoveredKey && hoveredKey !== entry.key ? 'opacity-40' : 'opacity-100'"
    >
      <a
        :href="entry.url"
        target="_blank"
        rel="noopener noreferrer"
        @mouseenter="hoveredKey = entry.key"
        @mousemove="(e) => handleItemMouseMove(e, entry.key)"
        @mouseleave="() => handleItemMouseLeave(entry.key)"
        class="group/link relative isolate flex items-center justify-between gap-3 overflow-hidden rounded-xl px-2.5 py-3 transition-all duration-300 hover:bg-(--accent-primary)/[0.05]"
      >
        <!-- Left Kinetic Indicator Bar -->
        <span
          aria-hidden="true"
          class="absolute bottom-2.5 left-0 top-2.5 w-[2px] origin-center scale-y-0 rounded-full bg-(--accent-primary) transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/link:scale-y-100"
        />

        <!-- Subtle Background Light Sweep -->
        <span
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 -z-10 -translate-x-full bg-gradient-to-r from-transparent via-(--accent-primary)/[0.06] to-transparent transition-transform duration-700 ease-out group-hover/link:translate-x-full"
        />

        <!-- Left Content: Index + Rolling Label + Host -->
        <span class="flex min-w-0 items-center gap-3 transition-transform duration-300 ease-out group-hover/link:translate-x-1.5">
          <!-- Micro Editorial Index -->
          <span class="font-mono text-[10px] text-(--ink-muted)/50 transition-colors duration-300 group-hover/link:text-(--accent-primary)">
            {{ entry.index }}
          </span>

          <span class="min-w-0">
            <!-- Dual-Layer Kinetic Text Roll -->
            <span class="relative block h-5 overflow-hidden text-sm font-semibold">
              <span class="block leading-5 text-(--ink-primary) transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/link:-translate-y-full">
                {{ entry.label }}
              </span>
              <span
                aria-hidden="true"
                class="block leading-5 text-(--accent-primary) transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/link:-translate-y-full"
              >
                {{ entry.label }}
              </span>
            </span>

            <!-- Host URL -->
            <span class="block truncate font-mono text-[11px] text-(--ink-muted) transition-colors duration-300 group-hover/link:text-(--ink-secondary)">
              {{ entry.host }}
            </span>
          </span>
        </span>

        <!-- Right Magnetic Portal Arrow Button -->
        <span
          :ref="(el) => { if (el) arrowRefs[entry.key] = el as HTMLElement }"
          aria-hidden="true"
          class="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-(--glass-border) bg-(--surface-subtle)/60 text-(--ink-secondary) transition-colors duration-300 group-hover/link:border-(--accent-primary)/50 group-hover/link:bg-(--accent-primary)/15 group-hover/link:text-(--accent-primary) group-hover/link:shadow-[0_0_16px_-4px_var(--accent-primary)]"
        >
          <!-- Primary Arrow (flies out top-right) -->
          <svg
            class="h-3.5 w-3.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/link:-translate-y-5 group-hover/link:translate-x-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path d="M7 17 17 7M7 7h10v10" />
          </svg>

          <!-- Secondary Arrow (flies in from bottom-left) -->
          <svg
            class="absolute h-3.5 w-3.5 -translate-x-5 translate-y-5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/link:translate-x-0 group-hover/link:translate-y-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path d="M7 17 17 7M7 7h10v10" />
          </svg>
        </span>
      </a>
    </li>
  </ul>
</template>