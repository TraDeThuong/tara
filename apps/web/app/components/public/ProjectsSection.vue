<script setup lang="ts">
import type { ProjectDto } from '@tara/contracts';
import { orbitModeFor } from '~/utils/project-orbit';

const props = defineProps<{
  projects: ProjectDto[];
}>();

const activeIndex = ref(0);
const activeProject = computed(() => props.projects[activeIndex.value] ?? props.projects[0] ?? null);
const titles = computed(() => props.projects.map((project) => project.title));
const mode = computed(() => orbitModeFor(props.projects.length));

watch(
  () => props.projects.length,
  (length) => {
    if (activeIndex.value >= length) activeIndex.value = 0;
  },
);

/*
 * Auto-cycle hold: the visitor is reading the detail panel.
 * - Mouse/pen: while the pointer is over the panel; leaving restarts the 10s count.
 * - Keyboard: while focus (focus-visible) is inside the panel.
 * - Touch (no hover): a touch on the panel holds until the next card / arrow selection.
 */
const hoverHold = ref(false);
const focusHold = ref(false);
const touchHold = ref(false);
const paused = computed(() => hoverHold.value || focusHold.value || touchHold.value);

function onPanelPointerEnter(event: PointerEvent) {
  if (event.pointerType !== 'touch') hoverHold.value = true;
}

function onPanelPointerLeave(event: PointerEvent) {
  if (event.pointerType !== 'touch') hoverHold.value = false;
}

function onPanelPointerDown(event: PointerEvent) {
  if (event.pointerType === 'touch') touchHold.value = true;
}

function onPanelFocusIn(event: FocusEvent) {
  const target = event.target as HTMLElement | null;
  focusHold.value = Boolean(target?.matches?.(':focus-visible'));
}

function onPanelFocusOut(event: FocusEvent) {
  const panel = event.currentTarget as HTMLElement;
  if (!panel.contains(event.relatedTarget as Node | null)) focusHold.value = false;
}

function select(index: number) {
  touchHold.value = false;
  activeIndex.value = index;
}
</script>

<template>
  <UiSectionFrame id="projects" fullscreen max-width="wide">
    <UiSectionHeader
      eyebrow="03 // Selected Builds"
      title="Projects"
      subtitle="Full-stack systems, developer tooling, and AI-assisted workflows."
      style-variant="hud-split"
      class="mb-6!"
    />

    <div
      v-if="activeProject"
      class="grid items-center gap-8 lg:gap-10"
      :class="mode === 'arc' ? 'lg:grid-cols-[auto_minmax(0,1fr)]' : 'lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]'"
    >
      <div data-reveal>
        <PublicProjectsOrbitStage
          :titles="titles"
          :active-index="activeIndex"
          :paused="paused"
          @select="select"
        />
      </div>

      <div
        data-reveal
        class="relative min-w-0"
        @pointerenter="onPanelPointerEnter"
        @pointerleave="onPanelPointerLeave"
        @pointerdown="onPanelPointerDown"
        @focusin="onPanelFocusIn"
        @focusout="onPanelFocusOut"
      >
        <!-- Beam from the orbit focus slot into the panel (desktop) -->
        <span class="projects-beam pointer-events-none absolute top-1/2 right-full hidden h-px w-10 lg:block" aria-hidden="true" />

        <PublicProjectsDetailPanel
          class="lg:h-[min(62svh,600px)]"
          :project="activeProject"
          :index="activeIndex"
          :total="projects.length"
        />
      </div>
    </div>

    <UiEmptyState
      v-else
      title="No published projects yet"
      description="Project case studies will appear here once published."
    />
  </UiSectionFrame>
</template>

<style scoped>
.projects-beam {
  background: linear-gradient(90deg, transparent, var(--accent-primary));
  box-shadow: 0 0 10px var(--accent-glow);
}
</style>
