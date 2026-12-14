<script setup lang="ts">
import { NuxtLink } from '#components';
import type { JournalProfileDto, JournalValueLinkedPost } from '@tara/contracts';
import { renderSafeMarkdown } from '~/utils/markdown';

const props = defineProps<{
  profile: JournalProfileDto;
  articleCount: number;
}>();

const storyRef = ref<HTMLElement | null>(null);
const headlineScrambleRef = ref<HTMLElement | null>(null);
const isScrambling = ref(false);

const renderedStory = computed(() => renderSafeMarkdown(props.profile.storyMarkdown));

function formatProofSummary(linkedPost: JournalValueLinkedPost): string {
  const parts: string[] = [];
  if (linkedPost.projectEvidenceCount > 0) {
    parts.push(
      `${linkedPost.projectEvidenceCount} ${linkedPost.projectEvidenceCount === 1 ? 'project' : 'projects'}`,
    );
  }
  if (linkedPost.experienceEvidenceCount > 0) {
    parts.push(
      `${linkedPost.experienceEvidenceCount} ${linkedPost.experienceEvidenceCount === 1 ? 'role' : 'roles'}`,
    );
  }
  if (parts.length > 0) {
    return parts.join(' · ');
  }
  return `${linkedPost.readingTimeMinutes} min proof`;
}

const wordCount = computed(() => {
  const plain = props.profile.storyMarkdown?.replace(/[#*_`>\-\[\]()]/g, ' ').trim();
  if (!plain) return 0;
  return plain.split(/\s+/).length;
});

// Update mouse-tracking spotlight coordinates per Tech Card
const handleCardMouseMove = (event: MouseEvent) => {
  const card = event.currentTarget as HTMLElement | null;
  if (!card) return;
  const rect = card.getBoundingClientRect();
  card.style.setProperty('--mx', `${event.clientX - rect.left}px`);
  card.style.setProperty('--my', `${event.clientY - rect.top}px`);
};

useGsap(storyRef, ({ gsap, reducedMotion }) => {
  if (reducedMotion) return;

  // 1. Stagger entrance for the whole section
  gsap.from('[data-journal-intro]', {
    y: 20,
    opacity: 0,
    duration: 0.75,
    stagger: 0.08,
    ease: 'power3.out',
    clearProps: 'transform,opacity',
  });

  // 2. Separate stagger for Operating Principle cards
  gsap.from('[data-principle-card]', {
    x: 16,
    opacity: 0,
    duration: 0.65,
    stagger: 0.1,
    delay: 0.25,
    ease: 'power2.out',
    clearProps: 'transform,opacity',
  });

  // 3. GSAP Text Scramble on H1 headline hover
  const headlineEl = headlineScrambleRef.value;
  if (!headlineEl) return;

  const glyphPool = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#$%&*<>[]{}';
  let scrambleTween: gsap.core.Tween | null = null;

  const triggerScramble = () => {
    const originalText = props.profile.headline || '';
    if (!originalText) return;

    scrambleTween?.kill();
    isScrambling.value = true;

    const proxy = { progress: 0 };
    const totalLength = originalText.length;

    scrambleTween = gsap.to(proxy, {
      progress: 1,
      duration: Math.min(1.15, Math.max(0.55, totalLength * 0.024)),
      ease: 'power2.out',
      onUpdate: () => {
        const lockedIndex = Math.floor(proxy.progress * totalLength);
        let scrambled = '';

        for (let i = 0; i < totalLength; i++) {
          const char = originalText[i];
          if (char === ' ' || char === '\n') {
            scrambled += char;
          } else if (i < lockedIndex) {
            scrambled += char;
          } else {
            scrambled += glyphPool[Math.floor(Math.random() * glyphPool.length)];
          }
        }

        headlineEl.textContent = scrambled;
      },
      onComplete: () => {
        headlineEl.textContent = originalText;
        isScrambling.value = false;
      },
    });
  };

  const parentHeading = headlineEl.parentElement;
  parentHeading?.addEventListener('mouseenter', triggerScramble);

  return () => {
    parentHeading?.removeEventListener('mouseenter', triggerScramble);
    scrambleTween?.kill();
  };
});
</script>

<template>
  <div ref="storyRef" class="relative">
    <UiSectionFrame id="identity" spacious>
      <!-- Ambient Tech Grid Backdrop -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-x-0 -top-6 h-80 opacity-40 [background-image:radial-gradient(var(--glass-border-accent)_1px,transparent_1px)] [background-size:20px_20px] [mask-image:radial-gradient(ellipse_70%_65%_at_50%_20%,#000_35%,transparent_100%)]"
      />

      <!-- Top Editorial Hero Banner -->
      <div class="relative mb-12 space-y-6">
        <div data-journal-intro class="flex flex-wrap items-center justify-between gap-3">
          <div class="inline-flex flex-wrap items-center gap-2.5">
            <span
              class="inline-flex items-center gap-2 rounded-md border border-(--glass-border-accent) bg-(--glass-bg) px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-(--accent-primary) shadow-[0_0_16px_-4px_var(--accent-primary)]"
            >
              <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-(--accent-primary)" />
              SYS.ID // PERSONAL JOURNAL
            </span>
            <span class="font-mono text-xs tracking-wider text-(--ink-muted)">
              [BEYOND_THE_RESUME]
            </span>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <UiCrystalButton href="#horizon" variant="glass" size="sm">
              Future Direction
            </UiCrystalButton>
            <UiCrystalButton v-if="articleCount > 0" href="#articles" variant="ghost" size="sm">
              Articles ({{ articleCount }})
            </UiCrystalButton>
          </div>
        </div>

        <!-- Headline with GSAP Scramble Hover (Grid overlap prevents layout shift) -->
        <div data-journal-intro class="space-y-2">
          <div class="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-(--ink-muted)">
            <span>&gt;_ SIGNAL_HEADLINE</span>
            <span
              class="transition-colors duration-200"
              :class="isScrambling ? 'text-(--accent-primary)' : 'opacity-60'"
            >
              {{ isScrambling ? '[DECODING...]' : '[HOVER_TO_DECODE]' }}
            </span>
          </div>

          <h1
            :aria-label="profile.headline"
            class="group relative grid cursor-default font-display text-3xl font-extrabold tracking-tight text-balance text-(--ink-primary) sm:text-5xl lg:leading-[1.12]"
          >
            <!-- Fixed-size placeholder layer -->
            <span aria-hidden="true" class="invisible col-start-1 row-start-1 select-none">
              {{ profile.headline }}
            </span>
            <!-- GSAP Scramble display layer -->
            <span
              ref="headlineScrambleRef"
              aria-hidden="true"
              class="col-start-1 row-start-1 transition-colors duration-300 group-hover:text-(--accent-primary)"
            >
              {{ profile.headline }}
            </span>
          </h1>
        </div>

        <p
          v-if="profile.subheadline"
          data-journal-intro
          class="max-w-3xl border-l-2 border-(--glass-border-accent) pl-4 text-base leading-relaxed text-(--ink-secondary) sm:text-lg"
        >
          {{ profile.subheadline }}
        </p>
      </div>

      <!-- Asymmetric 12-Col Grid: Narrative Dossier (Left) + Tech Principle Modules (Right) -->
      <div class="grid items-start gap-8 lg:grid-cols-12">
        <!-- LEFT CARD: High-Tech Narrative Dossier -->
        <div data-journal-intro class="lg:col-span-7">
          <UiGlassCard variant="crystal" padding="lg" class="group relative overflow-hidden">
            <!-- 4 HUD targeting corner brackets -->
            <span aria-hidden="true" class="pointer-events-none absolute top-0 left-0 h-3.5 w-3.5 border-t-2 border-l-2 border-(--accent-primary) opacity-75" />
            <span aria-hidden="true" class="pointer-events-none absolute top-0 right-0 h-3.5 w-3.5 border-t-2 border-r-2 border-(--accent-primary) opacity-75" />
            <span aria-hidden="true" class="pointer-events-none absolute bottom-0 left-0 h-3.5 w-3.5 border-b-2 border-l-2 border-(--accent-primary) opacity-75" />
            <span aria-hidden="true" class="pointer-events-none absolute bottom-0 right-0 h-3.5 w-3.5 border-b-2 border-r-2 border-(--accent-primary) opacity-75" />

            <!-- Subtle technical grid backdrop -->
            <div
              aria-hidden="true"
              class="pointer-events-none absolute inset-0 opacity-20 [background-image:linear-gradient(to_right,var(--glass-border)_1px,transparent_1px),linear-gradient(to_bottom,var(--glass-border)_1px,transparent_1px)] [background-size:32px_32px]"
            />

            <div class="relative space-y-6">
              <!-- Dossier Top Telemetry Bar -->
              <div class="flex flex-wrap items-center justify-between gap-3 border-b border-(--glass-border) pb-4">
                <div class="flex items-center gap-2.5">
                  <span class="rounded border border-(--glass-border-accent) bg-(--glass-bg) px-1.5 py-0.5 font-mono text-[10px] font-bold text-(--accent-primary)">
                    BIO.LOG
                  </span>
                  <span class="font-mono text-xs uppercase tracking-[0.18em] text-(--ink-primary)">
                    Who I Am &amp; Why I Build
                  </span>
                </div>

                <div class="flex items-center gap-3 font-mono text-[11px] text-(--ink-muted)">
                  <span v-if="wordCount > 0" class="hidden sm:inline">
                    {{ wordCount }} WORDS
                  </span>
                  <span class="inline-flex items-center gap-1.5 text-(--accent-primary)">
                    <span class="h-1.5 w-1.5 rounded-full bg-(--accent-primary) shadow-[0_0_8px_var(--accent-primary)]" />
                    ONLINE
                  </span>
                </div>
              </div>

              <!-- Markdown Prose -->
              <div class="tara-prose max-w-none" v-html="renderedStory" />

              <!-- Dossier Bottom Telemetry Bar -->
              <div class="flex items-center justify-between border-t border-(--glass-border) pt-3.5 font-mono text-[10px] uppercase tracking-[0.16em] text-(--ink-muted)">
                <span>ARCHIVE // VERIFIED_ENTRY</span>
                <span class="text-(--accent-primary)/80">UTF-8 // READY</span>
              </div>
            </div>
          </UiGlassCard>
        </div>

        <!-- RIGHT COLUMN: Operating Principles HUD Modules -->
        <div data-journal-intro class="space-y-4 lg:col-span-5">
          <div class="flex items-center gap-3 px-1">
            <span class="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-(--ink-muted)">
              Operating Principles
            </span>
            <span class="rounded border border-(--glass-border) px-1.5 py-0.5 font-mono text-[10px] text-(--accent-primary)">
              0{{ profile.values.length }}
            </span>
            <div class="crystal-beam-divider flex-1" />
          </div>

          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <component
              :is="valueItem.linkedPost ? NuxtLink : 'div'"
              v-for="(valueItem, index) in profile.values"
              :key="`${valueItem.code}-${index}`"
              :to="valueItem.linkedPost ? `/journal/${valueItem.linkedPost.slug}` : undefined"
              data-principle-card
              class="block focus:outline-none"
              :class="valueItem.linkedPost ? 'group rounded-2xl focus-visible:ring-2 focus-visible:ring-(--accent-primary)' : ''"
            >
              <UiGlassCard
                variant="hud"
                padding="md"
                interactive
                class="group relative overflow-hidden transition-all duration-300"
                :class="
                  valueItem.linkedPost
                    ? 'cursor-pointer hover:-translate-y-0.5 hover:border-(--glass-border-accent)'
                    : 'hover:-translate-y-0.5 hover:border-(--glass-border-accent)'
                "
                @mousemove="handleCardMouseMove"
              >
                <!-- Mouse-tracking radial spotlight -->
                <div
                  aria-hidden="true"
                  class="pointer-events-none absolute -inset-px opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                  style="background: radial-gradient(280px circle at var(--mx, 50%) var(--my, 50%), color-mix(in srgb, var(--accent-primary) 14%, transparent), transparent 75%);"
                />

                <!-- Horizontal laser scanline on hover -->
                <div
                  aria-hidden="true"
                  class="pointer-events-none absolute inset-x-0 top-0 h-[1px] -translate-x-full bg-gradient-to-r from-transparent via-(--accent-primary) to-transparent opacity-80 transition-transform duration-700 ease-out group-hover:translate-x-full"
                />

                <!-- Small HUD corner brackets glowing on hover -->
                <span
                  aria-hidden="true"
                  class="pointer-events-none absolute top-2 right-2 h-2 w-2 border-t border-r border-(--accent-primary) opacity-30 transition-all duration-300 group-hover:h-3 group-hover:w-3 group-hover:opacity-100"
                />
                <span
                  aria-hidden="true"
                  class="pointer-events-none absolute bottom-2 left-2 h-2 w-2 border-b border-l border-(--accent-primary) opacity-30 transition-all duration-300 group-hover:h-3 group-hover:w-3 group-hover:opacity-100"
                />

                <div class="relative space-y-2.5">
                  <!-- Telemetry Header for each Principle Card -->
                  <div class="flex items-center justify-between gap-2">
                    <div class="inline-flex items-center gap-2">
                      <span class="rounded border border-(--glass-border-accent) bg-(--glass-bg) px-2 py-0.5 font-mono text-[11px] font-semibold tracking-[0.14em] text-(--accent-primary)">
                        {{ valueItem.code }}
                      </span>
                      <span class="font-mono text-[10px] text-(--ink-muted)">
                        // MOD_0{{ index + 1 }}
                      </span>
                    </div>

                    <!-- 3 technical signal bars -->
                    <div aria-hidden="true" class="flex items-end gap-0.5">
                      <span class="h-1.5 w-0.5 rounded-full bg-(--accent-primary)/50 transition-colors group-hover:bg-(--accent-primary)" />
                      <span class="h-2.5 w-0.5 rounded-full bg-(--accent-primary)/70 transition-colors group-hover:bg-(--accent-primary)" />
                      <span class="h-3.5 w-0.5 rounded-full bg-(--ink-muted)/40 transition-colors group-hover:bg-(--accent-primary)" />
                    </div>
                  </div>

                  <h2 class="font-display text-base font-bold text-(--ink-primary) transition-colors duration-200 group-hover:text-(--accent-primary)">
                    {{ valueItem.title }}
                  </h2>

                  <p class="text-sm leading-relaxed text-(--ink-secondary)">
                    {{ valueItem.description }}
                  </p>

                  <!-- Proof Case Link Footer (shown only when a PUBLISHED post is linked) -->
                  <div
                    v-if="valueItem.linkedPost"
                    class="flex items-center justify-between gap-3 border-t border-(--glass-border)/70 pt-2.5 font-mono text-[11px]"
                  >
                    <span class="inline-flex items-center gap-1.5 text-(--ink-muted)">
                      <span class="h-1.5 w-1.5 rounded-full bg-(--accent-primary) shadow-[0_0_8px_var(--accent-primary)]" />
                      <span>{{ formatProofSummary(valueItem.linkedPost) }}</span>
                    </span>
                    <span class="inline-flex items-center gap-1 font-semibold text-(--accent-primary)">
                      <span>Read proof</span>
                      <span aria-hidden="true" class="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">↗</span>
                    </span>
                  </div>
                </div>
              </UiGlassCard>
            </component>
          </div>
        </div>
      </div>
    </UiSectionFrame>
  </div>
</template>