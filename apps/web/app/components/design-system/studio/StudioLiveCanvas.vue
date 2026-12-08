<script setup lang="ts">
import type { SkillProficiency } from '@tara/contracts';
import type gsapDefault from 'gsap';
import type { StudioSlotId, StudioState, ViewportSize } from './studio-config';

const props = defineProps<{
  state: StudioState;
  activeSlot: StudioSlotId;
  modalOpen: boolean;
  replayKey: number;
}>();

const emit = defineEmits<{
  'select-slot': [slot: StudioSlotId];
  'update:state': [patch: Partial<StudioState>];
  'open-modal': [];
  'close-modal': [];
  'replay-motion': [];
}>();

const activeTab = ref('alpha');
const sampleName = ref('');
const sampleEmail = ref('');
const sampleNotes = ref('');

const canvasRootRef = ref<HTMLElement | null>(null);
let gsapCtx: ReturnType<typeof gsapDefault.context> | null = null;
let scrollTriggerReady = false;
let unmounted = false;

const viewports: Array<{ id: ViewportSize; label: string }> = [
  { id: 'desktop', label: 'Desktop' },
  { id: 'tablet', label: 'Tablet' },
  { id: 'mobile', label: 'Mobile' },
];

const viewportFrameClass = computed(() => {
  switch (props.state.viewport) {
    case 'mobile':
      return 'max-w-[390px]';
    case 'tablet':
      return 'max-w-[768px]';
    case 'desktop':
    default:
      return 'max-w-full';
  }
});

const loreMetrics = [
  { value: '42+', label: 'Lorem Modules', meta: 'ALPHA' },
  { value: '98.6%', label: 'Ipsum Stability', meta: 'CORE' },
  { value: '12ms', label: 'Dolor Latency', meta: 'EDGE' },
  { value: '3.0', label: 'Sit Amet Spec', meta: 'SYNC' },
];

const loreTabs = [
  { id: 'alpha', label: 'Lorem Alpha', badge: '03' },
  { id: 'beta', label: 'Ipsum Beta', badge: '02' },
  { id: 'gamma', label: 'Dolor Gamma' },
];

const loreCards = [
  {
    eyebrow: 'Module 01',
    title: 'Lorem Ipsum Dolor',
    body: 'Consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
    tags: [
      { name: 'Lorem Core', proficiency: 'CORE' as SkillProficiency },
      { name: 'Ipsum Kit', proficiency: 'PROFICIENT' as SkillProficiency },
    ],
  },
  {
    eyebrow: 'Module 02',
    title: 'Tempor Incididunt',
    body: 'Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo.',
    tags: [
      { name: 'Dolor Engine', proficiency: 'CORE' as SkillProficiency },
      { name: 'Amet Lab', proficiency: 'EXPLORING' as SkillProficiency },
    ],
  },
  {
    eyebrow: 'Module 03',
    title: 'Magna Aliqua Node',
    body: 'Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.',
    tags: [
      { name: 'Elit Runtime', proficiency: 'PROFICIENT' as SkillProficiency },
      { name: 'Veniam UI', proficiency: 'EXPLORING' as SkillProficiency },
    ],
  },
];

const loreTimeline = [
  {
    period: 'PHASE 01 // 2025',
    title: 'Lorem Ipsum Foundation',
    subtitle: 'Quis Nostrud · Core Architecture',
    description:
      'Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium.',
    tags: ['Lorem', 'Ipsum', 'Crystal'],
  },
  {
    period: 'PHASE 02 // 2026',
    title: 'Consectetur Expansion',
    subtitle: 'Ullamco Laboris · 3D & Glass Layer',
    description:
      'Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut fugit, sed quia consequuntur.',
    tags: ['Dolor', 'Three.js', 'GSAP'],
  },
];

function slotBoxClass(slot: StudioSlotId): string {
  if (!props.state.showOutlines) {
    return 'cursor-pointer transition-all';
  }
  if (props.activeSlot === slot) {
    return 'relative cursor-pointer rounded-2xl ring-2 ring-(--accent-primary) ring-offset-4 ring-offset-(--surface-canvas) transition-all';
  }
  return 'relative cursor-pointer rounded-2xl border border-dashed border-transparent hover:border-(--glass-border-accent) transition-all';
}

async function runChoreography() {
  if (!import.meta.client || !canvasRootRef.value || unmounted) {
    return;
  }

  gsapCtx?.revert();
  gsapCtx = null;

  if (props.state.motion === 'off' || prefersReducedMotion()) {
    return;
  }

  await nextTick();
  const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
    import('gsap'),
    import('gsap/ScrollTrigger'),
  ]);

  if (unmounted || !canvasRootRef.value) {
    return;
  }

  if (!scrollTriggerReady) {
    gsap.registerPlugin(ScrollTrigger);
    scrollTriggerReady = true;
  }

  const preset = props.state.motion;
  const rootEl = canvasRootRef.value;

  gsapCtx = gsap.context(() => {
    // 1. Slow ambient floating orbs
    gsap.to('[data-motion="ambient-orb"]', {
      x: preset === 'cosmic-drift' ? 32 : 18,
      y: preset === 'cosmic-drift' ? -26 : -14,
      scale: preset === 'cosmic-drift' ? 1.12 : 1.06,
      duration: preset === 'hud-snap' ? 4.5 : 7,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut',
      stagger: 0.9,
    });

    // 2. Above-the-fold Hero & Navbar entrance
    const heroEase = preset === 'hud-snap' ? 'power4.out' : 'power3.out';
    const heroDuration = preset === 'hud-snap' ? 0.38 : preset === 'cosmic-drift' ? 0.8 : 0.6;
    const heroStagger = preset === 'hud-snap' ? 0.045 : 0.08;

    gsap.from('[data-motion="nav"]', {
      y: -14,
      opacity: 0,
      duration: heroDuration * 0.85,
      ease: heroEase,
      clearProps: 'transform,opacity',
    });

    gsap.from('[data-motion="hero-item"]', {
      y: preset === 'hud-snap' ? 14 : 24,
      scale: preset === 'cosmic-drift' ? 0.96 : 1,
      opacity: 0,
      duration: heroDuration,
      stagger: heroStagger,
      ease: heroEase,
      clearProps: 'transform,opacity',
    });

    gsap.from('[data-motion="hero-3d"]', {
      scale: preset === 'cosmic-drift' ? 0.88 : 0.94,
      opacity: 0,
      duration: heroDuration + 0.15,
      delay: 0.12,
      ease: heroEase,
      clearProps: 'transform,opacity',
    });

    gsap.from('[data-motion="metric"]', {
      y: preset === 'hud-snap' ? 10 : 18,
      opacity: 0,
      duration: heroDuration * 0.85,
      delay: 0.18,
      ease: heroEase,
      clearProps: 'transform,opacity',
    });

    // 3. ScrollTrigger reveals for lower sections
    const revealGroups = [
      { selector: '[data-motion="card"]', stagger: 0.09 },
      { selector: '[data-motion="timeline-item"]', stagger: 0.1 },
      { selector: '[data-motion="form-block"]', stagger: 0.1 },
    ];

    for (const group of revealGroups) {
      const targets = gsap.utils.toArray<HTMLElement>(group.selector, rootEl);
      if (targets.length === 0) {
        continue;
      }

      gsap.from(targets, {
        y: preset === 'hud-snap' ? 16 : 26,
        scale: preset === 'cosmic-drift' ? 0.95 : 1,
        opacity: 0,
        duration: heroDuration,
        stagger: group.stagger,
        ease: heroEase,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: targets[0],
          start: 'top 88%',
          once: true,
        },
      });
    }
  }, rootEl);
}

const serializedSlotStyles = computed(() =>
  JSON.stringify({
    navbar: props.state.navbar,
    hero: props.state.hero,
    threeScene: props.state.threeScene,
    show3dOrb: props.state.show3dOrb,
    badge: props.state.badge,
    primaryButton: props.state.primaryButton,
    secondaryButton: props.state.secondaryButton,
    buttonShape: props.state.buttonShape,
    metrics: props.state.metrics,
    divider: props.state.divider,
    sectionHeader: props.state.sectionHeader,
    tabs: props.state.tabs,
    card: props.state.card,
    skillChip: props.state.skillChip,
    timeline: props.state.timeline,
    input: props.state.input,
    modal: props.state.modal,
  }),
);

watch(
  [() => props.state.motion, () => props.replayKey],
  () => {
    void runChoreography();
  },
);

watch(serializedSlotStyles, async () => {
  if (
    !import.meta.client ||
    !canvasRootRef.value ||
    props.state.motion === 'off' ||
    prefersReducedMotion()
  ) {
    return;
  }
  await nextTick();
  const target = canvasRootRef.value.querySelector(`[data-slot="${props.activeSlot}"]`);
  if (!target) {
    return;
  }
  const { default: gsap } = await import('gsap');
  gsap.fromTo(
    target,
    { scale: 0.985, opacity: 0.78 },
    {
      scale: 1,
      opacity: 1,
      duration: 0.24,
      ease: 'power2.out',
      clearProps: 'transform,opacity',
    },
  );
});

onMounted(() => {
  void runChoreography();
});

onUnmounted(() => {
  unmounted = true;
  gsapCtx?.revert();
  gsapCtx = null;
});
</script>

<template>
  <section aria-label="Live Interactive Layout Canvas" class="min-w-0 flex-1 space-y-4">
    <!-- Top Canvas Toolbar -->
    <div class="glass-panel-strong flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5">
      <div class="flex flex-wrap items-center gap-2">
        <span class="font-mono text-[11px] text-(--ink-muted)">Selected:</span>
        <span class="rounded-lg border border-(--glass-border-accent) bg-(--glass-bg) px-2.5 py-0.5 font-mono text-xs font-semibold text-(--accent-primary)">
          {{ activeSlot }}
        </span>
        <button
          type="button"
          class="rounded-lg border border-(--glass-border) bg-(--surface-subtle)/70 px-2.5 py-0.5 font-mono text-[11px] text-(--ink-secondary) hover:border-(--glass-border-accent) hover:text-(--accent-primary) cursor-pointer"
          @click="emit('select-slot', 'motion')"
        >
          Motion: {{ state.motion }}
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="rounded-xl bg-gradient-to-r from-(--accent-primary) to-(--accent-secondary) px-3 py-1 font-mono text-[11px] font-medium text-white shadow-sm hover:brightness-110 cursor-pointer"
          @click="emit('replay-motion')"
        >
          Replay Motion
        </button>

        <div class="flex items-center gap-1 rounded-xl border border-(--glass-border) bg-(--surface-subtle)/70 p-0.5">
          <button
            v-for="vp in viewports"
            :key="vp.id"
            type="button"
            class="rounded-lg px-2.5 py-1 font-mono text-[11px] transition-colors cursor-pointer"
            :class="
              state.viewport === vp.id
                ? 'bg-(--glass-bg-strong) font-semibold text-(--accent-primary)'
                : 'text-(--ink-secondary) hover:text-(--ink-primary)'
            "
            @click="emit('update:state', { viewport: vp.id })"
          >
            {{ vp.label }}
          </button>
        </div>

        <button
          type="button"
          class="glass-panel rounded-xl px-3 py-1 font-mono text-[11px] text-(--ink-primary) hover:border-(--glass-border-accent) cursor-pointer"
          @click="emit('update:state', { showOutlines: !state.showOutlines })"
        >
          Outlines: {{ state.showOutlines ? 'ON' : 'OFF' }}
        </button>
      </div>
    </div>

    <!-- Centered Responsive Preview Canvas -->
    <div
      ref="canvasRootRef"
      class="crystal-ambient-bg crystal-ambient-bg--contained relative mx-auto w-full space-y-8 overflow-hidden rounded-3xl border border-(--glass-border) p-4 shadow-inner transition-all duration-300 sm:p-7"
      :class="viewportFrameClass"
    >
      <!-- Ambient Floating Glow Orbs -->
      <div
        aria-hidden="true"
        data-motion="ambient-orb"
        class="pointer-events-none -top-20 -left-16 absolute h-64 w-64 rounded-full bg-(--accent-glow) blur-3xl opacity-75"
      />
      <div
        aria-hidden="true"
        data-motion="ambient-orb"
        class="pointer-events-none -bottom-24 -right-12 absolute h-72 w-72 rounded-full bg-indigo-400/20 blur-3xl opacity-70"
      />

      <!-- Slot 1: Navbar -->
      <div
        data-motion="nav"
        data-slot="navbar"
        :class="slotBoxClass('navbar')"
        @click.stop="emit('select-slot', 'navbar')"
      >
        <span
          v-if="state.showOutlines"
          class="mb-1.5 inline-block font-mono text-[10px] uppercase tracking-wider text-(--accent-primary)"
        >
          [Navbar: {{ state.navbar }}]
        </span>
        <UiNavbarFrame :style-variant="state.navbar" brand="LOREM">
          <template #actions>
            <UiCrystalButton
              :variant="state.secondaryButton"
              :shape="state.buttonShape"
              :magnetic="state.buttonMagnetic"
              size="sm"
              @click.stop="emit('select-slot', 'buttons')"
            >
              Action
            </UiCrystalButton>
          </template>
        </UiNavbarFrame>
      </div>

      <!-- Slot 2: Hero (Contains clickable Badge & Buttons) -->
      <div
        data-slot="hero"
        :class="slotBoxClass('hero')"
        @click.stop="emit('select-slot', 'hero')"
      >
        <span
          v-if="state.showOutlines"
          class="mb-1.5 inline-block font-mono text-[10px] uppercase tracking-wider text-(--accent-primary)"
        >
          [Hero: {{ state.hero }}]
        </span>

        <div
          :class="
            state.hero === 'hud-frame'
              ? 'glass-panel glass-hud-frame rounded-3xl p-6 sm:p-8'
              : 'py-2'
          "
        >
          <div
            class="grid items-center gap-6"
            :class="
              state.hero === 'centered-crystal'
                ? 'mx-auto max-w-2xl text-center'
                : state.show3dOrb && state.viewport === 'desktop'
                  ? 'lg:grid-cols-12'
                  : ''
            "
          >
            <div
              class="space-y-4"
              :class="
                state.hero !== 'centered-crystal' && state.show3dOrb && state.viewport === 'desktop'
                  ? 'lg:col-span-6'
                  : ''
              "
            >
              <!-- Nested Clickable Slot: Status Badge -->
              <div
                data-motion="hero-item"
                data-slot="badge"
                class="inline-block"
                :class="slotBoxClass('badge')"
                @click.stop="emit('select-slot', 'badge')"
              >
                <UiStatusBadge
                  label="LOREM IPSUM STATUS"
                  :style-variant="state.badge"
                  :pulse="state.badgePulse"
                />
              </div>

              <h1
                data-motion="hero-item"
                class="font-display text-3xl font-extrabold tracking-tight sm:text-4xl"
              >
                <span class="text-crystal">LOREM IPSUM</span>
                <span class="mt-1 block text-lg font-semibold text-(--ink-primary) sm:text-xl">
                  Dolor Sit Amet Consectetur Adipiscing
                </span>
              </h1>

              <p
                data-motion="hero-item"
                class="text-sm leading-relaxed text-(--ink-secondary)"
                :class="state.hero === 'centered-crystal' ? 'mx-auto max-w-prose' : 'max-w-prose'"
              >
                Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip
                ex ea commodo consequat. Duis aute irure dolor in reprehenderit in voluptate.
              </p>

              <!-- Nested Clickable Slot: Buttons -->
              <div
                data-motion="hero-item"
                data-slot="buttons"
                class="inline-flex flex-wrap items-center gap-3 pt-1"
                :class="[
                  state.hero === 'centered-crystal' ? 'justify-center' : '',
                  slotBoxClass('buttons'),
                ]"
                @click.stop="emit('select-slot', 'buttons')"
              >
                <UiCrystalButton
                  :variant="state.primaryButton"
                  :shape="state.buttonShape"
                  :magnetic="state.buttonMagnetic"
                  size="md"
                >
                  Primary Action
                </UiCrystalButton>
                <UiCrystalButton
                  :variant="state.secondaryButton"
                  :shape="state.buttonShape"
                  :magnetic="state.buttonMagnetic"
                  size="md"
                >
                  Secondary Action
                </UiCrystalButton>
              </div>
            </div>

            <div
              v-if="state.show3dOrb"
              data-motion="hero-3d"
              :class="
                state.hero === 'centered-crystal'
                  ? 'mx-auto w-full max-w-md pt-2'
                  : state.viewport === 'desktop'
                    ? 'lg:col-span-6'
                    : ''
              "
            >
              <UiGlassCard
                :variant="state.card"
                padding="sm"
                :interactive="state.cardInteractive"
                :tilt="state.cardInteractive && state.cardTilt"
              >
                <ThreeNebulaPedestalScene
                  v-if="state.threeScene === 'nebula-pedestal'"
                  aspect-class="h-[300px] sm:h-[340px]"
                />
                <ThreeCrystalOrbScene
                  v-else
                  aspect-class="h-[240px] sm:h-[280px]"
                />
              </UiGlassCard>
            </div>
          </div>
        </div>
      </div>

      <!-- Slot 3: Metrics -->
      <div
        data-motion="metric"
        data-slot="metrics"
        :class="slotBoxClass('metrics')"
        @click.stop="emit('select-slot', 'metrics')"
      >
        <span
          v-if="state.showOutlines"
          class="mb-1.5 inline-block font-mono text-[10px] uppercase tracking-wider text-(--accent-primary)"
        >
          [Metrics: {{ state.metrics }}]
        </span>
        <UiStatMetric :items="loreMetrics" :style-variant="state.metrics" />
      </div>

      <!-- Slot 4: Divider -->
      <div
        data-slot="divider"
        :class="slotBoxClass('divider')"
        @click.stop="emit('select-slot', 'divider')"
      >
        <span
          v-if="state.showOutlines"
          class="mb-1 inline-block font-mono text-[10px] uppercase tracking-wider text-(--accent-primary)"
        >
          [Divider: {{ state.divider }}]
        </span>
        <UiDivider :style-variant="state.divider" label="SECTION 02" />
      </div>

      <!-- Slot 5: Section Header + Tabs + Cards + Skill Chips -->
      <div class="space-y-6">
        <div
          data-slot="sectionHeader"
          :class="slotBoxClass('sectionHeader')"
          @click.stop="emit('select-slot', 'sectionHeader')"
        >
          <UiSectionHeader
            eyebrow="Lorem Eyebrow"
            title="Consectetur Adipiscing Grid"
            subtitle="Click any card surface or nested tag chip to customize its individual visual treatment."
            :style-variant="state.sectionHeader"
            class="mb-0!"
          />
        </div>

        <div
          data-slot="tabs"
          :class="slotBoxClass('tabs')"
          @click.stop="emit('select-slot', 'tabs')"
        >
          <UiTabs v-model="activeTab" :items="loreTabs" :style-variant="state.tabs" />
        </div>

        <div
          data-slot="card"
          class="grid gap-4"
          :class="state.viewport === 'mobile' ? 'grid-cols-1' : 'md:grid-cols-3'"
          @click.stop="emit('select-slot', 'card')"
        >
          <UiGlassCard
            v-for="card in loreCards"
            :key="card.title"
            data-motion="card"
            :variant="state.card"
            padding="md"
            :interactive="state.cardInteractive"
            :tilt="state.cardInteractive && state.cardTilt"
            :class="slotBoxClass('card')"
            @click.stop="emit('select-slot', 'card')"
          >
            <div class="space-y-3">
              <p class="font-mono text-[10px] uppercase tracking-wider text-(--accent-primary)">
                {{ card.eyebrow }}
              </p>
              <h3 class="font-display text-base font-bold text-(--ink-primary)">
                {{ card.title }}
              </h3>
              <p class="text-xs leading-relaxed text-(--ink-secondary)">
                {{ card.body }}
              </p>

              <!-- Nested Clickable Slot: Skill Chips -->
              <div
                data-slot="skillChip"
                class="flex flex-wrap gap-2 pt-1"
                :class="slotBoxClass('skillChip')"
                @click.stop="emit('select-slot', 'skillChip')"
              >
                <UiSkillChip
                  v-for="tag in card.tags"
                  :key="tag.name"
                  :name="tag.name"
                  :proficiency="tag.proficiency"
                  :style-variant="state.skillChip"
                />
              </div>
            </div>
          </UiGlassCard>
        </div>
      </div>

      <!-- Slot 6: Timeline -->
      <div
        data-slot="timeline"
        :class="slotBoxClass('timeline')"
        @click.stop="emit('select-slot', 'timeline')"
      >
        <span
          v-if="state.showOutlines"
          class="mb-2 inline-block font-mono text-[10px] uppercase tracking-wider text-(--accent-primary)"
        >
          [Timeline: {{ state.timeline }}]
        </span>
        <div class="space-y-3">
          <UiTimelineItem
            v-for="(item, idx) in loreTimeline"
            :key="item.title"
            data-motion="timeline-item"
            :period="item.period"
            :title="item.title"
            :subtitle="item.subtitle"
            :description="item.description"
            :tags="item.tags"
            :style-variant="state.timeline"
            :is-last="idx === loreTimeline.length - 1"
          />
        </div>
      </div>

      <!-- Slot 7: Form Inputs + Modal Launcher -->
      <div
        class="grid gap-5"
        :class="state.viewport === 'mobile' ? 'grid-cols-1' : 'md:grid-cols-12'"
      >
        <div
          data-motion="form-block"
          data-slot="input"
          :class="[
            state.viewport === 'mobile' ? '' : 'md:col-span-7',
            slotBoxClass('input'),
          ]"
          @click.stop="emit('select-slot', 'input')"
        >
          <UiGlassCard
            :variant="state.card"
            padding="lg"
            :interactive="state.cardInteractive"
            :tilt="state.cardInteractive && state.cardTilt"
          >
            <div class="space-y-4">
              <p class="font-mono text-[11px] uppercase tracking-wider text-(--accent-primary)">
                Form Inputs ({{ state.input }})
              </p>
              <div class="grid gap-3 sm:grid-cols-2">
                <UiInputField
                  v-model="sampleName"
                  label="Lorem Name"
                  placeholder="Jane Doe"
                  :style-variant="state.input"
                />
                <UiInputField
                  v-model="sampleEmail"
                  label="Ipsum Email"
                  type="email"
                  placeholder="lorem@ipsum.dev"
                  :style-variant="state.input"
                />
              </div>
              <UiInputField
                v-model="sampleNotes"
                label="Dolor Message"
                placeholder="Write a sample message..."
                multiline
                :rows="3"
                :style-variant="state.input"
              />
            </div>
          </UiGlassCard>
        </div>

        <div
          data-motion="form-block"
          data-slot="modal"
          :class="[
            state.viewport === 'mobile' ? '' : 'md:col-span-5',
            slotBoxClass('modal'),
          ]"
          @click.stop="emit('select-slot', 'modal')"
        >
          <UiGlassCard
            :variant="state.card"
            padding="lg"
            :interactive="state.cardInteractive"
            :tilt="state.cardInteractive && state.cardTilt"
            class="h-full"
          >
            <div class="flex h-full flex-col justify-between gap-4">
              <div class="space-y-2">
                <p class="font-mono text-[11px] uppercase tracking-wider text-(--accent-primary)">
                  Overlay ({{ state.modal }})
                </p>
                <h3 class="font-display text-base font-bold text-(--ink-primary)">
                  Modal &amp; Drawer Preview
                </h3>
                <p class="text-xs leading-relaxed text-(--ink-secondary)">
                  Click the button below to test how the selected modal or drawer surface animates
                  over the frosted backdrop.
                </p>
              </div>
              <UiCrystalButton
                :variant="state.primaryButton"
                :shape="state.buttonShape"
                :magnetic="state.buttonMagnetic"
                size="md"
                @click.stop="emit('select-slot', 'modal'); emit('open-modal')"
              >
                Launch {{ state.modal }}
              </UiCrystalButton>
            </div>
          </UiGlassCard>
        </div>
      </div>
    </div>

    <!-- Live Modal / Drawer Preview -->
    <UiModalSurface
      :open="modalOpen"
      :style-variant="state.modal"
      eyebrow="Interactive Studio Overlay"
      :title="`Lorem Ipsum — ${state.modal}`"
      @close="emit('close-modal')"
    >
      <p>
        Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut
        labore et dolore magna aliqua. Press Escape or click outside to close.
      </p>
      <template #footer>
        <UiCrystalButton
          :variant="state.secondaryButton"
          :shape="state.buttonShape"
          :magnetic="state.buttonMagnetic"
          size="sm"
          @click="emit('close-modal')"
        >
          Close
        </UiCrystalButton>
        <UiCrystalButton
          :variant="state.primaryButton"
          :shape="state.buttonShape"
          :magnetic="state.buttonMagnetic"
          size="sm"
          @click="emit('close-modal')"
        >
          Apply
        </UiCrystalButton>
      </template>
    </UiModalSurface>
  </section>
</template>
