<script setup lang="ts">
/**
 * Hero display name with a HUD "decode" intro: per-character rise + blur-in while glyphs
 * scramble before settling (same cyber-scramble language as the admin headers).
 * The last word carries the accent gradient, a periodic crystal glint and a terminal caret.
 * Hovering the name replays the decode. Screen readers get the plain name.
 */
const props = withDefaults(
  defineProps<{
    fullName: string;
    nickname?: string | null;
    /** Seconds to wait before the intro starts (lets the meta bar draw first). */
    delay?: number;
  }>(),
  { nickname: null, delay: 0.3 },
);

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/<>#%&*';

const nameRef = ref<HTMLElement | null>(null);
const glintRef = ref<HTMLElement | null>(null);

const lines = computed(() => {
  const words = props.fullName.trim().split(/\s+/);
  const tail = words.pop() ?? '';
  return { lead: words.join(' '), tail };
});

const leadChars = computed(() => Array.from(lines.value.lead));
const tailChars = computed(() => Array.from(lines.value.tail));

// Each tail char shows its own slice of one gradient so the word reads as a single sweep.
function tailCharStyle(index: number) {
  const count = tailChars.value.length;
  return {
    backgroundSize: `${count * 100}% 100%`,
    backgroundPosition: `${count > 1 ? (index / (count - 1)) * 100 : 0}% 0`,
  };
}

let replayDecode: (() => void) | null = null;

// SSR renders the name hidden ("pending") so it doesn't flash before GSAP loads and runs the intro.
const introPending = ref(true);

useGsap(nameRef, ({ gsap, reducedMotion }) => {
  // gsap.from() below sets the hidden start state inline, so the CSS gate can drop right away.
  introPending.value = false;
  if (reducedMotion || !nameRef.value) return;

  const chars = Array.from(nameRef.value.querySelectorAll<HTMLElement>('[data-char]'));
  let decodeTween: gsap.core.Tween | null = null;

  // Scramble every glyph, settling left to right as progress advances.
  const decode = (duration: number) => {
    decodeTween?.kill();
    // Lock each glyph's width so the line doesn't jitter while glyphs swap (Orbitron isn't monospace).
    chars.forEach((el) => {
      el.textContent = el.dataset.char ?? '';
    });
    const widths = chars.map((el) => el.getBoundingClientRect().width);
    chars.forEach((el, i) => {
      el.style.width = `${widths[i]}px`;
      el.style.textAlign = 'center';
    });
    const state = { p: 0 };
    let frame = 0;
    decodeTween = gsap.to(state, {
      p: 1,
      duration,
      ease: 'none',
      onUpdate: () => {
        frame += 1;
        if (frame % 2) return; // swap every other frame so glyphs stay legible
        chars.forEach((el, i) => {
          const settleAt = 0.25 + (i / chars.length) * 0.75;
          el.textContent =
            state.p >= settleAt
              ? (el.dataset.char ?? '')
              : (GLYPHS[Math.floor(Math.random() * GLYPHS.length)] ?? '');
        });
      },
      onComplete: () => {
        chars.forEach((el) => {
          el.textContent = el.dataset.char ?? '';
          el.style.width = '';
          el.style.textAlign = '';
        });
      },
    });
  };

  gsap.from(chars, {
    yPercent: 110,
    opacity: 0,
    filter: 'blur(8px)',
    duration: 0.9,
    stagger: 0.035,
    delay: props.delay,
    ease: 'expo.out',
    clearProps: 'transform,opacity,filter',
    onStart: () => decode(1.2),
  });

  // autoAlpha toggles visibility, which the CSS blink keyframes (opacity) can't override.
  gsap.from('[data-gsap="name-caret"]', { autoAlpha: 0, duration: 0.3, delay: props.delay + 1.1 });
  if (props.nickname?.trim()) {
    gsap.from('[data-gsap="name-nickname"]', {
      opacity: 0,
      y: 8,
      duration: 0.45,
      delay: props.delay + 1.0,
      ease: 'power2.out',
      clearProps: 'transform,opacity',
    });
  }

  // Crystal glint sweeping across the gradient word.
  if (glintRef.value) {
    gsap.fromTo(
      glintRef.value,
      { backgroundPosition: '160% 0' },
      {
        backgroundPosition: '-60% 0',
        duration: 1.4,
        ease: 'power2.inOut',
        delay: props.delay + 1.4,
        repeat: -1,
        repeatDelay: 3.8,
      },
    );
  }

  replayDecode = () => {
    if (!decodeTween?.isActive()) decode(0.6);
  };
}, { pauseOffscreen: true });

onBeforeUnmount(() => {
  replayDecode = null;
});
</script>

<template>
  <h1
    ref="nameRef"
    :data-intro="introPending ? 'pending' : undefined"
    class="hero-name font-display text-4xl leading-[1.02] font-extrabold tracking-tight select-none sm:text-5xl xl:text-6xl"
    @mouseenter="replayDecode?.()"
  >
    <span class="sr-only">
      {{ nickname?.trim() ? `${fullName} (aka ${nickname.trim()})` : fullName }}
    </span>

    <span v-if="leadChars.length" aria-hidden="true" class="block overflow-hidden pb-1">
      <span class="block whitespace-nowrap text-(--ink-primary)">
        <template v-for="(char, i) in leadChars" :key="`l${i}`">
          <span v-if="char === ' '" class="inline-block w-[0.3em]" />
          <span v-else class="name-char inline-block" :data-char="char">{{ char }}</span>
        </template>
      </span>
    </span>

    <span aria-hidden="true" class="flex flex-wrap items-center gap-x-4 gap-y-2 overflow-hidden pb-2">
      <span class="relative inline-flex items-end whitespace-nowrap">
        <span
          v-for="(char, i) in tailChars"
          :key="`t${i}`"
          class="name-char name-char--accent inline-block bg-gradient-to-r from-(--accent-primary) via-(--accent-secondary) to-(--accent-primary) bg-clip-text text-transparent"
          :style="tailCharStyle(i)"
          :data-char="char"
        >{{ char }}</span>

        <!-- Glint layer: same text, white highlight band clipped to the glyphs -->
        <span ref="glintRef" class="name-glint pointer-events-none absolute inset-0 bg-clip-text text-transparent">
          {{ lines.tail }}
        </span>

        <!-- Terminal caret -->
        <span
          data-gsap="name-caret"
          class="name-caret ml-[0.14em] mb-[0.1em] inline-block h-[0.11em] w-[0.5em] rounded-[1px] bg-(--accent-primary) shadow-[0_0_12px_var(--accent-primary)]"
        />
      </span>

      <span
        v-if="nickname?.trim()"
        data-gsap="name-nickname"
        class="inline-flex items-center rounded-full border border-(--accent-primary)/30 bg-(--accent-primary)/10 px-3 py-1 font-mono text-xs font-semibold tracking-wider text-(--accent-primary) sm:text-sm"
      >
        aka {{ nickname.trim() }}
      </span>
    </span>
  </h1>
</template>

<style scoped>
.name-char {
  transition:
    transform 0.25s cubic-bezier(0.22, 1, 0.36, 1),
    color 0.25s ease,
    text-shadow 0.25s ease,
    filter 0.25s ease;
}

.name-char:hover {
  transform: translateY(-8%);
  color: var(--accent-primary);
  text-shadow: 0 0 18px var(--accent-glow);
}

/* Gradient glyphs are transparent: glow with drop-shadow instead of text-shadow */
.name-char--accent:hover {
  color: transparent;
  text-shadow: none;
  filter: drop-shadow(0 0 10px var(--accent-primary));
}

.name-glint {
  background-image: linear-gradient(
    100deg,
    transparent 40%,
    rgba(255, 255, 255, 0.95) 50%,
    transparent 60%
  );
  background-size: 250% 100%;
  background-position: 160% 0;
  background-repeat: no-repeat;
  /* Match the char spacing so the highlight sits exactly on the glyphs */
  letter-spacing: inherit;
}

.name-caret {
  animation: caret-blink 1.05s steps(1) infinite;
}

@keyframes caret-blink {
  50% {
    opacity: 0;
  }
}

/* Hidden until GSAP takes over; auto-reveals after 2.5s if the GSAP chunk never loads */
.hero-name[data-intro='pending'] [data-char],
.hero-name[data-intro='pending'] .name-caret {
  opacity: 0;
  animation: name-intro-fallback 0s 2.5s forwards;
}

@keyframes name-intro-fallback {
  to {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero-name[data-intro='pending'] [data-char],
  .hero-name[data-intro='pending'] .name-caret {
    opacity: 1;
    animation: none;
  }

  .name-caret {
    animation: none;
  }
}
</style>
