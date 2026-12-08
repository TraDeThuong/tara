<script setup lang="ts">
import type { EducationDto } from '@tara/contracts';
import { formatDateRange } from '~/utils/format';

/**
 * Holographic display case: the credential card floats above a projector pedestal
 * on a perspective grid floor, with highlights pinned around it as technical callouts.
 */
const props = defineProps<{
  item: EducationDto;
  index: number;
}>();

interface Callout {
  label: string;
  text: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

// Highlights become callouts. Without highlights, core facts are pinned instead so the stage never looks empty.
const callouts = computed<Callout[]>(() => {
  if (props.item.highlights.length > 0) {
    return props.item.highlights.map((text, i) => ({ label: `Highlight ${pad(i + 1)}`, text }));
  }
  const facts: Callout[] = [{ label: 'Degree', text: props.item.degree }];
  if (props.item.fieldOfStudy) facts.push({ label: 'Field', text: props.item.fieldOfStudy });
  facts.push({
    label: 'Period',
    text: formatDateRange(props.item.startDate, props.item.endDate, props.item.isCurrent),
  });
  return facts;
});

// Alternate sides so both flanks stay balanced.
const leftCallouts = computed(() => callouts.value.filter((_, i) => i % 2 === 0));
const rightCallouts = computed(() => callouts.value.filter((_, i) => i % 2 === 1));

// ---- Hover interactions (desktop callouts only) ---------------------------------
const caseRef = ref<HTMLElement | null>(null);
const listenerCleanups: Array<() => void> = [];
const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#/<>';

useGsap(caseRef, ({ gsap, reducedMotion }) => {
  const root = caseRef.value;
  if (!root || reducedMotion || !window.matchMedia('(hover: hover)').matches) return;

  const items = gsap.utils.toArray<HTMLElement>('[data-callout]', root);
  const boxes = items.map((li) => li.querySelector<HTMLElement>('[data-callout-box]'));
  const tilt = root.querySelector<HTMLElement>('[data-card-tilt]');
  const cardGlow = root.querySelector<HTMLElement>('[data-card-glow]');

  items.forEach((li, i) => {
    const dir = li.dataset.side === 'left' ? 1 : -1; // +1: card sits to the right
    const box = boxes[i];
    const boxGlow = li.querySelector<HTMLElement>('[data-callout-glow]');
    const label = li.querySelector<HTMLElement>('[data-callout-label]');
    const fill = li.querySelector<HTMLElement>('[data-wire-fill]');
    const packet = li.querySelector<HTMLElement>('[data-wire-packet]');
    const node = li.querySelector<HTMLElement>('[data-wire-node]');
    const labelText = label?.dataset.text ?? '';
    if (!box || !boxGlow || !fill || !packet || !node) return;

    // Per-callout state: reversible on leave.
    const tl = gsap
      .timeline({ paused: true, defaults: { ease: 'power3.out' } })
      .to(box, { x: 10 * dir, scale: 1.04, duration: 0.4 }, 0)
      .to(boxGlow, { opacity: 1, duration: 0.35 }, 0)
      .fromTo(
        fill,
        { scaleX: 0 },
        { scaleX: 1, duration: 0.45, ease: 'power2.inOut' },
        0.05,
      );

    const scramble = { p: 0 };

    const onEnter = () => {
      tl.timeScale(1).play();

      // Siblings step back so the hovered record reads first.
      gsap.to(
        boxes.filter((_, j) => j !== i),
        { opacity: 0.4, duration: 0.3, overwrite: 'auto' },
      );

      // Label decodes from noise into its text.
      if (label && labelText) {
        scramble.p = 0;
        gsap.to(scramble, {
          p: 1,
          duration: 0.5,
          ease: 'none',
          overwrite: true,
          onUpdate: () => {
            const n = Math.floor(scramble.p * labelText.length);
            label.textContent =
              labelText.slice(0, n) +
              labelText
                .slice(n)
                .replace(/\S/g, () => SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)] ?? '#');
          },
          onComplete: () => {
            label.textContent = labelText;
          },
        });
      }

      // Data packet travels down the wire; the card-side node bursts on arrival,
      // then the card leans toward the callout and lights up.
      gsap
        .timeline()
        .fromTo(
          packet,
          { left: dir === 1 ? '0%' : '100%', opacity: 1 },
          { left: dir === 1 ? '100%' : '0%', duration: 0.42, ease: 'power2.in' },
        )
        .set(packet, { opacity: 0 })
        .fromTo(node, { scale: 1 }, { scale: 2, duration: 0.18, ease: 'power2.out', yoyo: true, repeat: 1 }, '<');

      gsap.to(tilt, { rotateY: 5 * dir, rotateX: -1.5, duration: 0.7, ease: 'power3.out', delay: 0.3, overwrite: 'auto' });
      gsap.to(cardGlow, { opacity: 1, duration: 0.4, delay: 0.35, overwrite: 'auto' });
    };

    const onLeave = () => {
      tl.timeScale(1.6).reverse();
      gsap.to(boxes, { opacity: 1, duration: 0.3, overwrite: 'auto' });
      gsap.to(tilt, { rotateY: 0, rotateX: 0, duration: 0.8, ease: 'power3.out', overwrite: 'auto' });
      gsap.to(cardGlow, { opacity: 0, duration: 0.4, overwrite: 'auto' });
      gsap.killTweensOf(scramble);
      if (label) label.textContent = labelText;
    };

    li.addEventListener('mouseenter', onEnter);
    li.addEventListener('mouseleave', onLeave);
    listenerCleanups.push(() => {
      li.removeEventListener('mouseenter', onEnter);
      li.removeEventListener('mouseleave', onLeave);
    });
  });
});

onUnmounted(() => {
  listenerCleanups.forEach((cleanup) => cleanup());
  listenerCleanups.length = 0;
});
</script>

<template>
  <div ref="caseRef" class="edu-case relative">
    <!-- Perspective grid floor -->
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-0 -bottom-10 -z-10 h-64 overflow-hidden sm:h-80"
    >
      <div class="edu-case__floor absolute inset-x-[-25%] bottom-0 h-[220%]" />
    </div>

    <div
      class="relative grid items-center gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,36rem)_minmax(0,1fr)]"
    >
      <!-- Left callouts (desktop): box, then connector reaching the card edge -->
      <ul class="hidden flex-col gap-7 lg:flex" role="list">
        <li
          v-for="callout in leftCallouts"
          :key="callout.label"
          class="flex items-center"
          data-callout
          data-side="left"
        >
          <div class="edu-case__callout ml-auto max-w-60 text-right" data-callout-box>
            <span aria-hidden="true" class="edu-case__callout-glow" data-callout-glow />
            <p
              class="relative font-mono text-[10px] uppercase tracking-[0.22em] text-(--accent-primary)"
              data-callout-label
              :data-text="callout.label"
            >{{ callout.label }}</p>
            <p class="relative mt-1 text-sm leading-snug text-(--ink-primary)">{{ callout.text }}</p>
          </div>
          <span aria-hidden="true" class="edu-case__wire edu-case__wire--to-right">
            <span class="edu-case__wire-fill" data-wire-fill />
            <span class="edu-case__wire-packet" data-wire-packet />
            <span class="edu-case__wire-node" data-wire-node />
          </span>
        </li>
      </ul>

      <!-- Centre: light cone, floating card, pedestal -->
      <div class="relative flex flex-col items-center">
        <!-- Light cone projected up from the pedestal -->
        <div
          aria-hidden="true"
          class="pointer-events-none absolute bottom-7 left-1/2 -z-10 h-[110%] w-[120%] -translate-x-1/2 blur-md"
        >
          <div class="edu-case__cone h-full w-full" />
        </div>

        <div class="edu-case__float relative z-10 w-full perspective-[1400px]">
          <div class="relative" data-card-tilt>
            <div
              aria-hidden="true"
              class="edu-case__card-glow pointer-events-none absolute -inset-px rounded-3xl"
              data-card-glow
            />
            <PublicEducationItem :item="item" :index="index" />
          </div>
          <!-- Scan line sweeping over the card -->
          <div
            aria-hidden="true"
            class="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl"
          >
            <div class="edu-case__scan absolute inset-x-0 h-16" />
          </div>
        </div>

        <!-- Card shadow on the floor + projector pedestal -->
        <div aria-hidden="true" class="relative mt-10 h-14 w-64 sm:mt-14 sm:w-80 lg:w-96">
          <div class="edu-case__shadow absolute inset-x-8 -top-4 h-3 rounded-[50%]" />
          <div class="edu-case__base absolute inset-x-0 top-1/2 h-6 rounded-b-[50%]" />
          <div class="edu-case__pulse absolute inset-0 rounded-[50%] border border-(--accent-primary)/50" />
          <div class="absolute inset-0 rounded-[50%] border border-(--glass-border-accent) bg-(--glass-bg) backdrop-blur-md" />
          <div class="edu-case__emitter absolute inset-x-[18%] inset-y-[22%] rounded-[50%]" />
          <div class="absolute inset-x-[38%] inset-y-[38%] rounded-[50%] bg-(--accent-primary) blur-[2px]" />
        </div>
      </div>

      <!-- Right callouts (desktop): connector from the card edge, then box -->
      <ul class="hidden flex-col gap-7 lg:flex" role="list">
        <li
          v-for="callout in rightCallouts"
          :key="callout.label"
          class="flex items-center"
          data-callout
          data-side="right"
        >
          <span aria-hidden="true" class="edu-case__wire edu-case__wire--to-left">
            <span class="edu-case__wire-fill" data-wire-fill />
            <span class="edu-case__wire-packet" data-wire-packet />
            <span class="edu-case__wire-node" data-wire-node />
          </span>
          <div class="edu-case__callout mr-auto max-w-60" data-callout-box>
            <span aria-hidden="true" class="edu-case__callout-glow" data-callout-glow />
            <p
              class="relative font-mono text-[10px] uppercase tracking-[0.22em] text-(--accent-primary)"
              data-callout-label
              :data-text="callout.label"
            >{{ callout.label }}</p>
            <p class="relative mt-1 text-sm leading-snug text-(--ink-primary)">{{ callout.text }}</p>
          </div>
        </li>
      </ul>
    </div>

    <!-- Mobile / tablet: callouts stacked below the pedestal -->
    <ul class="mt-6 grid gap-3 sm:grid-cols-2 lg:hidden" role="list">
      <li v-for="callout in callouts" :key="callout.label" class="edu-case__callout">
        <p class="font-mono text-[10px] uppercase tracking-[0.22em] text-(--accent-primary)">
          {{ callout.label }}
        </p>
        <p class="mt-1 text-sm leading-snug text-(--ink-primary)">{{ callout.text }}</p>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.edu-case__callout {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--glass-border);
  border-radius: 0.875rem;
  background: var(--glass-bg);
  padding: 0.625rem 0.875rem;
  box-shadow: var(--glass-shadow);
  backdrop-filter: blur(16px);
}

/* Accent wash + border shown while a callout is hovered (opacity driven by GSAP). */
.edu-case__callout-glow {
  position: absolute;
  inset: 0;
  border: 1px solid var(--glass-border-accent);
  border-radius: inherit;
  background: linear-gradient(
    120deg,
    color-mix(in srgb, var(--accent-primary) 14%, transparent),
    color-mix(in srgb, var(--accent-secondary) 8%, transparent) 60%,
    transparent
  );
  box-shadow: inset 0 0 18px color-mix(in srgb, var(--accent-primary) 18%, transparent);
  opacity: 0;
}

/* Connector: dashed line from callout to the card edge, with a node at each end. */
.edu-case__wire {
  position: relative;
  flex: 1 1 auto;
  min-width: 2rem;
  height: 1px;
  background-image: linear-gradient(
    90deg,
    var(--glass-border-accent) 50%,
    transparent 50%
  );
  background-size: 6px 1px;
}

.edu-case__wire::before {
  content: '';
  position: absolute;
  top: 50%;
  border-radius: 9999px;
  transform: translateY(-50%);
}

/* Small node at the callout end */
.edu-case__wire::before {
  width: 5px;
  height: 5px;
  background: var(--glass-border-accent);
}

/* Solid beam that fills the wire from the callout side on hover. */
.edu-case__wire-fill {
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, var(--accent-primary), var(--accent-tertiary));
  box-shadow: 0 0 8px var(--accent-glow);
  transform: scaleX(0);
}

/* Bright packet that travels toward the card. */
.edu-case__wire-packet {
  position: absolute;
  top: 50%;
  width: 18px;
  height: 3px;
  margin-left: -9px;
  border-radius: 9999px;
  background: #fff;
  box-shadow:
    0 0 6px var(--accent-tertiary),
    0 0 14px var(--accent-primary);
  transform: translateY(-50%);
  opacity: 0;
}

/* Glowing node on the card edge. */
.edu-case__wire-node {
  position: absolute;
  top: 50%;
  width: 8px;
  height: 8px;
  margin-top: -4px;
  border-radius: 9999px;
  background: var(--accent-primary);
  box-shadow: 0 0 10px var(--accent-glow);
}

/* Card outline glow while a callout is hovered (opacity driven by GSAP). */
.edu-case__card-glow {
  border: 1px solid var(--accent-primary);
  box-shadow:
    0 0 0 4px color-mix(in srgb, var(--accent-primary) 10%, transparent),
    0 0 40px -6px var(--accent-glow);
  opacity: 0;
}

.edu-case__wire--to-right::before {
  left: 0;
}
.edu-case__wire--to-right .edu-case__wire-node {
  right: -4px;
}
.edu-case__wire--to-right .edu-case__wire-fill {
  transform-origin: left center;
}
.edu-case__wire--to-left::before {
  right: 0;
}
.edu-case__wire--to-left .edu-case__wire-node {
  left: -4px;
}
.edu-case__wire--to-left .edu-case__wire-fill {
  transform-origin: right center;
}

/* Receding grid floor, fading out toward the horizon and the sides. */
.edu-case__floor {
  background-image:
    linear-gradient(to right, color-mix(in srgb, var(--accent-primary) 38%, transparent) 1px, transparent 1px),
    linear-gradient(to bottom, color-mix(in srgb, var(--accent-primary) 38%, transparent) 1px, transparent 1px);
  background-size: 48px 48px;
  transform: perspective(520px) rotateX(68deg);
  transform-origin: bottom center;
  mask-image: radial-gradient(ellipse 55% 70% at 50% 100%, #000 20%, transparent 75%);
}

/* Trapezoid beam: narrow at the pedestal, wide behind the card. */
.edu-case__cone {
  clip-path: polygon(40% 100%, 60% 100%, 100% 0, 0 0);
  background: linear-gradient(
    to top,
    color-mix(in srgb, var(--accent-primary) 34%, transparent) 0%,
    color-mix(in srgb, var(--accent-secondary) 10%, transparent) 40%,
    transparent 75%
  );
}

/* Cylinder side of the pedestal, darker toward the bottom edge. */
.edu-case__base {
  border: 1px solid var(--glass-border-accent);
  border-top: 0;
  background: linear-gradient(
    to bottom,
    color-mix(in srgb, var(--accent-primary) 18%, var(--glass-bg)),
    color-mix(in srgb, var(--accent-secondary) 10%, var(--glass-bg))
  );
}

.edu-case__emitter {
  background: radial-gradient(
    ellipse at center,
    color-mix(in srgb, var(--accent-primary) 70%, transparent) 0%,
    color-mix(in srgb, var(--accent-tertiary) 25%, transparent) 55%,
    transparent 75%
  );
}

.edu-case__shadow {
  background: radial-gradient(ellipse at center, rgba(15, 27, 45, 0.28), transparent 70%);
  filter: blur(4px);
  animation: edu-shadow 6s ease-in-out infinite;
}

.edu-case__float {
  animation: edu-float 6s ease-in-out infinite;
}

.edu-case__scan {
  top: -4rem;
  background: linear-gradient(
    to bottom,
    transparent,
    color-mix(in srgb, var(--accent-tertiary) 16%, transparent) 70%,
    color-mix(in srgb, var(--accent-primary) 45%, transparent) 98%,
    transparent
  );
  animation: edu-scan 4.5s cubic-bezier(0.45, 0, 0.55, 1) infinite;
}

.edu-case__pulse {
  animation: edu-pulse 3s ease-out infinite;
}

@keyframes edu-float {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-10px);
  }
}

/* Shadow tightens as the card rises. */
@keyframes edu-shadow {
  0%,
  100% {
    transform: scaleX(1);
    opacity: 1;
  }
  50% {
    transform: scaleX(0.85);
    opacity: 0.6;
  }
}

@keyframes edu-scan {
  0% {
    top: -4rem;
  }
  70%,
  100% {
    top: 100%;
  }
}

@keyframes edu-pulse {
  0% {
    transform: scale(1);
    opacity: 0.8;
  }
  100% {
    transform: scale(1.45);
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .edu-case__float,
  .edu-case__shadow,
  .edu-case__pulse {
    animation: none;
  }
  .edu-case__scan {
    display: none;
  }
}
</style>
