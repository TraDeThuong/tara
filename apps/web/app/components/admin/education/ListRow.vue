<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import gsap from 'gsap';
import type { EducationDto } from '@tara/contracts';
import type { TimelineItemStyle } from '~/components/ui/TimelineItem.vue';
import { formatDateRange, getInitials } from '~/utils/format';

const props = withDefaults(
  defineProps<{
    item: EducationDto;
    busy: boolean;
    isLast?: boolean;
    styleVariant?: TimelineItemStyle;
  }>(),
  {
    isLast: false,
    styleVariant: 'hud-rail',
  },
);

const emit = defineEmits<{
  toggle: [];
  edit: [];
  delete: [];
}>();

// GSAP refs
const rootRef = ref<HTMLElement | null>(null);
const cardRef = ref<HTMLElement | null>(null);
const railLineRef = ref<HTMLElement | null>(null);
const nodePulseRef = ref<HTMLElement | null>(null);
const spotlightRef = ref<HTMLElement | null>(null);

// Scramble-text state
const displayedTitle = ref(props.item.degree);
const isHovered = ref(false);
let scrambleTween: gsap.core.Tween | null = null;
let ctx: gsap.Context | null = null;

// Keep the title in sync after an edit refreshes the item.
watch(
  () => props.item.degree,
  (degree) => {
    scrambleTween?.kill();
    displayedTitle.value = degree;
  },
);

const formattedOrder = computed(() =>
  String(props.item.sortOrder).padStart(2, '0')
);

const institutionInitials = computed(() => getInitials(props.item.institution));

const metaItems = computed(() =>
  [props.item.institution, props.item.fieldOfStudy].filter(Boolean)
);

// Cyber scramble text effect (plain GSAP)
function triggerTextScramble() {
  const targetText = props.item.degree;
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/+-*#';
  const progress = { value: 0 };

  scrambleTween?.kill();
  scrambleTween = gsap.to(progress, {
    value: 1,
    duration: 0.55,
    ease: 'power2.out',
    onUpdate: () => {
      const revealCount = Math.floor(progress.value * targetText.length);
      let output = '';
      for (let i = 0; i < targetText.length; i++) {
        if (targetText[i] === ' ') {
          output += ' ';
        } else if (i < revealCount) {
          output += targetText[i];
        } else {
          output += chars[Math.floor(Math.random() * chars.length)];
        }
      }
      displayedTitle.value = output;
    },
    onComplete: () => {
      displayedTitle.value = targetText;
    },
  });
}

// 3D tilt & mouse-follow spotlight
function handleMouseMove(e: MouseEvent) {
  if (!cardRef.value) return;
  const rect = cardRef.value.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  const centerX = rect.width / 2;
  const centerY = rect.height / 2;
  const rotateX = ((y - centerY) / centerY) * -2.5; // max 2.5deg tilt
  const rotateY = ((x - centerX) / centerX) * 2.5;

  gsap.to(cardRef.value, {
    rotateX,
    rotateY,
    transformPerspective: 1000,
    duration: 0.4,
    ease: 'power2.out',
  });

  if (spotlightRef.value) {
    gsap.to(spotlightRef.value, {
      x: x - 150,
      y: y - 150,
      opacity: 1,
      duration: 0.25,
      ease: 'power1.out',
    });
  }
}

function handleMouseEnter() {
  isHovered.value = true;
  triggerTextScramble();
}

function handleMouseLeave() {
  isHovered.value = false;
  if (cardRef.value) {
    gsap.to(cardRef.value, {
      rotateX: 0,
      rotateY: 0,
      duration: 0.6,
      ease: 'elastic.out(1, 0.5)',
    });
  }
  if (spotlightRef.value) {
    gsap.to(spotlightRef.value, {
      opacity: 0,
      duration: 0.4,
    });
  }
}

onMounted(() => {
  ctx = gsap.context(() => {
    // 1. Entrance Animation
    const tl = gsap.timeline({
      defaults: { ease: 'power3.out' },
    });

    tl.from(cardRef.value, {
      y: 24,
      opacity: 0,
      scale: 0.98,
      duration: 0.65,
    })
      .from(
        '.gsap-stagger-item',
        {
          x: -12,
          opacity: 0,
          duration: 0.45,
          stagger: 0.06,
        },
        '-=0.35'
      );

    // 2. Laser rail along the timeline
    if (railLineRef.value) {
      gsap.fromTo(
        railLineRef.value,
        { scaleY: 0 },
        {
          scaleY: 1,
          transformOrigin: 'top center',
          duration: 0.9,
          ease: 'power2.inOut',
        }
      );
    }

    // 3. Sonar pulse for ongoing studies (isCurrent)
    if (props.item.isCurrent && nodePulseRef.value) {
      gsap.to(nodePulseRef.value, {
        scale: 2.6,
        opacity: 0,
        duration: 1.8,
        repeat: -1,
        ease: 'power2.out',
      });
    }
  }, rootRef.value!);
});

onUnmounted(() => {
  scrambleTween?.kill();
  ctx?.revert();
});
</script>

<template>
  <article
    ref="rootRef"
    class="group relative flex gap-4 sm:gap-6 pb-8 last:pb-0 select-none"
    :class="{ 'opacity-60 pointer-events-none': busy }"
  >
    <!-- LEFT: KINETIC HUD RAIL & RADAR NODE -->
    <div class="relative flex flex-col items-center pt-1.5 shrink-0 w-7">
      <!-- Tactical Node -->
      <div class="relative flex items-center justify-center w-5 h-5">
        <!-- Sonar wave (only while isCurrent) -->
        <span
          v-if="item.isCurrent"
          ref="nodePulseRef"
          class="absolute inset-0 rounded-full bg-(--accent-primary)/50"
        />
        <!-- Outer Hexagon / Diamond Frame -->
        <span
          class="relative z-10 flex items-center justify-center w-4 h-4 rotate-45 border transition-all duration-300"
          :class="[
            item.isCurrent
              ? 'border-(--accent-primary) bg-(--accent-primary)/20 shadow-[0_0_12px_var(--accent-primary)]'
              : 'border-(--ink-muted)/40 bg-(--surface-elevated) group-hover:border-(--accent-primary)',
          ]"
        >
          <span
            class="w-1.5 h-1.5 transition-colors duration-300"
            :class="
              item.isCurrent
                ? 'bg-(--accent-primary)'
                : 'bg-(--ink-muted) group-hover:bg-(--accent-primary)'
            "
          />
        </span>
      </div>

      <!-- Vertical Laser Rail -->
      <div
        v-if="!isLast"
        class="relative w-[1.5px] flex-1 mt-2 bg-(--ink-muted)/15 overflow-hidden"
      >
        <div
          ref="railLineRef"
          class="w-full h-full bg-gradient-to-b from-(--accent-primary) via-(--accent-primary)/40 to-transparent"
        />
      </div>
    </div>

    <!-- RIGHT: INTERACTIVE TACTICAL DOSSIER CARD -->
    <div
      ref="cardRef"
      class="relative flex-1 overflow-hidden rounded-xl border border-(--ink-muted)/15 bg-(--surface-elevated)/70 backdrop-blur-md p-4 sm:p-5 transition-colors duration-300 hover:border-(--accent-primary)/50 shadow-sm hover:shadow-lg"
      @mousemove="handleMouseMove"
      @mouseenter="handleMouseEnter"
      @mouseleave="handleMouseLeave"
    >
      <!-- Mouse Spotlight Glow -->
      <div
        ref="spotlightRef"
        aria-hidden="true"
        class="pointer-events-none absolute w-[300px] h-[300px] rounded-full opacity-0 blur-2xl transition-opacity"
        style="background: radial-gradient(circle, color-mix(in srgb, var(--accent-primary) 16%, transparent) 0%, transparent 70%);"
      />

      <!-- HUD corner brackets -->
      <span
        aria-hidden="true"
        class="pointer-events-none absolute top-0 left-0 w-2.5 h-2.5 border-t-2 border-l-2 border-(--accent-primary)/0 group-hover:border-(--accent-primary) transition-all duration-300"
      />
      <span
        aria-hidden="true"
        class="pointer-events-none absolute top-0 right-0 w-2.5 h-2.5 border-t-2 border-r-2 border-(--accent-primary)/0 group-hover:border-(--accent-primary) transition-all duration-300"
      />
      <span
        aria-hidden="true"
        class="pointer-events-none absolute bottom-0 left-0 w-2.5 h-2.5 border-b-2 border-l-2 border-(--accent-primary)/0 group-hover:border-(--accent-primary) transition-all duration-300"
      />
      <span
        aria-hidden="true"
        class="pointer-events-none absolute bottom-0 right-0 w-2.5 h-2.5 border-b-2 border-r-2 border-(--accent-primary)/0 group-hover:border-(--accent-primary) transition-all duration-300"
      />

      <!-- Watermark index number -->
      <span
        aria-hidden="true"
        class="pointer-events-none absolute -bottom-3 right-3 font-mono text-6xl font-black tracking-tighter text-(--ink-primary)/[0.03] group-hover:text-(--accent-primary)/[0.08] transition-colors duration-500"
      >
        #{{ formattedOrder }}
      </span>

      <!-- TOP BAR: Period + Badges + Admin Actions -->
      <div class="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-(--ink-muted)/10">
        <div class="flex flex-wrap items-center gap-2">
          <!-- Telemetry Date Pill -->
          <div class="inline-flex items-center gap-1.5 rounded-md bg-(--ink-primary)/[0.04] px-2.5 py-1 font-mono text-[11px] font-medium tracking-wide text-(--ink-primary)">
            <span
              class="h-1.5 w-1.5 rounded-full"
              :class="item.isCurrent ? 'bg-emerald-400 animate-pulse' : 'bg-(--accent-primary)'"
            />
            <span>{{ formatDateRange(item.startDate, item.endDate, item.isCurrent) }}</span>
          </div>

          <!-- Order Tag -->
          <span class="font-mono text-[11px] text-(--ink-muted) px-1.5 py-0.5 rounded border border-(--ink-muted)/15">
            SEQ::{{ formattedOrder }}
          </span>

          <!-- Existing Status Badges -->
          <div class="flex items-center gap-1.5">
            <AdminStatusBadge :status="item.status" />
            <UBadge
              v-if="item.isCurrent"
              color="primary"
              variant="soft"
              size="xs"
              class="font-mono uppercase tracking-wider"
            >
              Studying
            </UBadge>
          </div>
        </div>

        <!-- Admin Row Actions -->
        <div class="relative z-20">
          <AdminRowActions
            :status="item.status"
            :busy="busy"
            delete-label="Delete education"
            @toggle="emit('toggle')"
            @edit="emit('edit')"
            @delete="emit('delete')"
          />
        </div>
      </div>

      <!-- HEADER: Degree (Scramble Effect) & Institution Metadata -->
      <div class="relative z-10 mt-3.5 flex items-start gap-3.5">
        <!-- Institution logo (EDUCATION_LOGO) or monogram fallback -->
        <div
          class="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-(--ink-muted)/15 bg-white/90 dark:bg-white/95"
        >
          <img
            v-if="item.logo"
            :src="item.logo.publicUrl"
            :alt="`${item.institution} logo`"
            loading="lazy"
            class="h-full w-full object-contain p-1.5"
          />
          <span v-else class="font-mono text-sm font-bold text-slate-500">
            {{ institutionInitials }}
          </span>
        </div>

        <div class="min-w-0 flex-1">
        <h3
          class="font-mono text-base sm:text-lg font-bold tracking-tight text-(--ink-primary) group-hover:text-(--accent-primary) transition-colors duration-200"
        >
          {{ displayedTitle }}
        </h3>

        <!-- Structured Metadata Chips -->
        <div
          v-if="metaItems.length > 0"
          class="mt-1.5 flex flex-wrap items-center gap-y-1 gap-x-2 text-xs text-(--ink-secondary)"
        >
          <template v-for="(meta, mIdx) in metaItems" :key="mIdx">
            <span
              class="inline-flex items-center gap-1"
              :class="mIdx === 0 ? 'font-semibold text-(--ink-primary)' : 'text-(--ink-muted)'"
            >
              {{ meta }}
            </span>
            <span
              v-if="mIdx < metaItems.length - 1"
              aria-hidden="true"
              class="text-(--accent-primary)/60 font-mono text-[10px]"
            >
              //
            </span>
          </template>
        </div>
        </div>
      </div>

      <!-- HIGHLIGHTS LIST -->
      <ul
        v-if="item.highlights.length > 0"
        class="relative z-10 mt-3.5 space-y-2 text-xs leading-relaxed text-(--ink-secondary)"
      >
        <li
          v-for="(highlight, idx) in item.highlights"
          :key="idx"
          class="gsap-stagger-item group/item flex items-start gap-2.5 rounded-md px-2 py-1 -mx-2 transition-colors hover:bg-(--ink-primary)/[0.03]"
        >
          <span
            aria-hidden="true"
            class="mt-1.5 flex h-2 w-2 shrink-0 items-center justify-center"
          >
            <span
              class="h-1.5 w-1.5 rotate-45 bg-(--accent-primary) transition-transform duration-300 group-hover/item:rotate-90 group-hover/item:scale-125"
            />
          </span>
          <span class="group-hover/item:text-(--ink-primary) transition-colors">
            {{ highlight }}
          </span>
        </li>
      </ul>
    </div>
  </article>
</template>