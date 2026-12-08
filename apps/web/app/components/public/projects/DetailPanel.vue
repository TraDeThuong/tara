<script setup lang="ts">
import type { ProjectDto } from '@tara/contracts';
import gsap from 'gsap';
import { renderSafeMarkdown } from '~/utils/markdown';

/**
 * Right half of the Projects section: the full detail "screen" of the focused project.
 * Content swaps with a GSAP crossfade + scan sweep when the orbit changes project.
 */
const props = defineProps<{
  project: ProjectDto;
  index: number;
  total: number;
}>();

const description = computed(() => renderSafeMarkdown(props.project.description));
const counter = computed(
  () => `${String(props.index + 1).padStart(2, '0')} / ${String(props.total).padStart(2, '0')}`,
);

const scanEl = ref<HTMLElement | null>(null);

function onLeave(el: Element, done: () => void) {
  if (prefersReducedMotion()) return done();
  gsap.to(el, { opacity: 0, x: -18, duration: 0.22, ease: 'power2.in', onComplete: done });
}

function onEnter(el: Element, done: () => void) {
  if (prefersReducedMotion()) return done();
  const items = el.querySelectorAll('[data-panel-item]');
  const tl = gsap.timeline({ onComplete: done });
  tl.fromTo(el, { opacity: 0, x: 26 }, { opacity: 1, x: 0, duration: 0.5, ease: 'power3.out' });
  if (items.length > 0) {
    tl.fromTo(
      items,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.45, stagger: 0.05, ease: 'power3.out', clearProps: 'transform' },
      '<0.05',
    );
  }
  if (scanEl.value) {
    tl.fromTo(
      scanEl.value,
      { top: '0%', opacity: 1 },
      { top: '100%', opacity: 0, duration: 0.7, ease: 'power2.inOut' },
      0,
    );
  }
}
</script>

<template>
  <div class="detail-panel glass-panel glass-hud-frame relative flex flex-col overflow-hidden rounded-2xl">
    <!-- Header strip -->
    <div class="flex items-center justify-between gap-3 border-b border-(--glass-border) px-5 py-3">
      <span class="font-mono text-[11px] uppercase tracking-[0.22em] text-(--accent-primary)">
        Project Detail // {{ counter }}
      </span>
      <span class="flex items-center gap-1.5" aria-hidden="true">
        <span class="h-1.5 w-1.5 rounded-full bg-(--accent-primary) shadow-[0_0_8px_var(--accent-glow)]" />
        <span class="h-1.5 w-1.5 rounded-full bg-(--accent-primary)/50" />
        <span class="h-1.5 w-1.5 rounded-full bg-(--accent-primary)/25" />
      </span>
    </div>

    <span ref="scanEl" class="detail-scan pointer-events-none absolute inset-x-0 z-10 h-px opacity-0" aria-hidden="true" />

    <div class="relative min-h-0 flex-1">
      <Transition mode="out-in" :css="false" @leave="onLeave" @enter="onEnter">
        <article :key="project.id" class="absolute inset-0 flex flex-col max-lg:relative">
          <div class="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
            <!-- Title block -->
            <header data-panel-item class="space-y-2">
              <div class="flex flex-wrap items-center gap-2">
                <UiStatusBadge v-if="project.featured" label="Featured" tone="accent" />
                <UiStatusBadge v-if="project.videoUrl" label="Video Demo" tone="success" />
                <span
                  v-if="project.role"
                  class="rounded-full border border-(--glass-border) bg-(--glass-bg) px-2.5 py-0.5 font-mono text-[11px] text-(--ink-secondary)"
                >
                  {{ project.role }}
                </span>
              </div>
              <h3 class="font-display text-2xl font-bold tracking-tight text-(--ink-primary) sm:text-[1.7rem]">
                {{ project.title }}
              </h3>
              <p class="text-sm leading-relaxed text-(--ink-secondary)">
                {{ project.summary }}
              </p>
            </header>

            <PublicProjectsMediaViewer data-panel-item :project="project" />

            <!-- Tech stack -->
            <div v-if="project.techStack.length > 0" data-panel-item class="space-y-2">
              <p class="font-mono text-[11px] uppercase tracking-[0.18em] text-(--ink-muted)">Tech Stack</p>
              <div class="flex flex-wrap gap-1.5">
                <span
                  v-for="tech in project.techStack"
                  :key="tech"
                  class="rounded-lg border border-(--glass-border) bg-(--glass-bg) px-2.5 py-0.5 font-mono text-[11px] text-(--ink-primary)"
                >
                  {{ tech }}
                </span>
              </div>
            </div>

            <!-- Case study write-up -->
            <div v-if="project.description" data-panel-item class="space-y-2">
              <p class="font-mono text-[11px] uppercase tracking-[0.18em] text-(--ink-muted)">
                Case Study // Architecture &amp; Implementation
              </p>
              <div class="tara-prose text-sm" v-html="description" />
            </div>
          </div>

          <!-- Actions -->
          <footer class="flex flex-wrap items-center justify-between gap-3 border-t border-(--glass-border) px-5 py-3 sm:px-6">
            <UiCrystalButton :to="`/projects/${project.slug}`" variant="glass" size="sm">
              Full Case Study →
            </UiCrystalButton>
            <div class="flex items-center gap-4 font-mono text-xs">
              <a
                v-if="project.liveUrl"
                :href="project.liveUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="text-(--ink-secondary) transition-colors hover:text-(--accent-primary)"
              >
                Live ↗
              </a>
              <a
                v-if="project.repoUrl"
                :href="project.repoUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="text-(--ink-secondary) transition-colors hover:text-(--accent-primary)"
              >
                Repo ↗
              </a>
            </div>
          </footer>
        </article>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.detail-scan {
  background: linear-gradient(90deg, transparent, var(--accent-primary), transparent);
  box-shadow: 0 0 12px var(--accent-glow);
}
</style>
