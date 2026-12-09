<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * Editorial About Strip — Enhanced Edition
 * - Cursor-tracking spotlight & border glow (GSAP quickTo)
 * - Architectural micro-interactions & kinetic accents
 * - Smooth ScrollTrigger entrance
 */

const props = defineProps<{
  html: string;
  links?: Record<string, string> | null;
}>();

const hasLinks = computed(() =>
  Object.values(props.links ?? {}).some((url) => url.trim())
);

const sectionRef = ref<HTMLElement | null>(null);
const dividerRef = ref<HTMLElement | null>(null);
const dividerBeamRef = ref<HTMLElement | null>(null);
const spotlightRef = ref<HTMLElement | null>(null);
const borderGlowRef = ref<HTMLElement | null>(null);
const indexRefs = ref<HTMLElement[]>([]);

let ctx: gsap.Context | undefined;
let xToSpotlight: gsap.QuickToFunc | null = null;
let yToSpotlight: gsap.QuickToFunc | null = null;
let xToBorder: gsap.QuickToFunc | null = null;
let yToBorder: gsap.QuickToFunc | null = null;
let yToBeam: gsap.QuickToFunc | null = null;

// Mouse tracking for Spotlight & Laser Beam effects
const handleMouseMove = (e: MouseEvent) => {
  if (!sectionRef.value) return;
  const rect = sectionRef.value.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  xToSpotlight?.(x);
  yToSpotlight?.(y);
  xToBorder?.(x);
  yToBorder?.(y);
  yToBeam?.(y);
};

const handleMouseEnter = () => {
  gsap.to([spotlightRef.value, borderGlowRef.value], {
    opacity: 1,
    duration: 0.45,
    ease: "power2.out",
  });
};

const handleMouseLeave = () => {
  gsap.to([spotlightRef.value, borderGlowRef.value], {
    opacity: 0,
    duration: 0.6,
    ease: "power2.out",
  });
};

onMounted(() => {
  if (!sectionRef.value) return;

  ctx = gsap.context(() => {
    const section = sectionRef.value!;

    // 1. Setup high-performance quickTo for Spotlight & Border Glow
    if (spotlightRef.value) {
      xToSpotlight = gsap.quickTo(spotlightRef.value, "x", {
        duration: 0.55,
        ease: "power3.out",
      });
      yToSpotlight = gsap.quickTo(spotlightRef.value, "y", {
        duration: 0.55,
        ease: "power3.out",
      });
    }

    if (borderGlowRef.value) {
      xToBorder = gsap.quickTo(borderGlowRef.value, "--mouse-x", {
        duration: 0.3,
        ease: "power2.out",
      });
      yToBorder = gsap.quickTo(borderGlowRef.value, "--mouse-y", {
        duration: 0.3,
        ease: "power2.out",
      });
    }

    if (dividerBeamRef.value) {
      yToBeam = gsap.quickTo(dividerBeamRef.value, "y", {
        duration: 0.6,
        ease: "power3.out",
      });
    }

    // 2. Entrance Reveal Animation
    const elements = section.querySelectorAll("[data-reveal]");
    gsap.set(elements, { y: 26, opacity: 0 });

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: section,
        start: "top 85%",
        once: true,
      },
    });

    tl.to(elements, {
      y: 0,
      opacity: 1,
      duration: 0.85,
      stagger: 0.1,
      ease: "power3.out",
    });

    // 3. Vertical Divider Line Draw
    if (dividerRef.value) {
      gsap.fromTo(
        dividerRef.value,
        { scaleY: 0, transformOrigin: "top" },
        {
          scaleY: 1,
          duration: 1.1,
          ease: "power3.inOut",
          scrollTrigger: {
            trigger: section,
            start: "top 82%",
            once: true,
          },
        }
      );
    }

    // 4. Index Badges Pop-in
    if (indexRefs.value.length) {
      gsap.fromTo(
        indexRefs.value,
        { rotate: -14, scale: 0.65, opacity: 0 },
        {
          rotate: 0,
          scale: 1,
          opacity: 1,
          duration: 0.9,
          stagger: 0.15,
          ease: "back.out(1.8)",
          scrollTrigger: {
            trigger: section,
            start: "top 85%",
            once: true,
          },
        }
      );
    }
  }, sectionRef.value);
});

onUnmounted(() => {
  ctx?.revert();
});
</script>

<template>
  <section
    v-if="html || hasLinks"
    ref="sectionRef"
    @mousemove="handleMouseMove"
    @mouseenter="handleMouseEnter"
    @mouseleave="handleMouseLeave"
    class="about-strip group/card relative isolate overflow-hidden rounded-[2rem] border border-(--glass-border) bg-(--glass-bg) p-6 transition-colors duration-500 hover:border-(--accent-primary)/30 sm:p-8 lg:p-10"
  >
    <!-- 1. Cursor-Tracking Ambient Spotlight -->
    <div
      ref="spotlightRef"
      class="pointer-events-none absolute -left-48 -top-48 z-0 h-96 w-96 rounded-full opacity-0 blur-3xl will-change-transform"
      style="background: radial-gradient(circle, color-mix(in srgb, var(--accent-primary) 16%, transparent) 0%, transparent 70%);"
    />

    <!-- 2. Cursor-Tracking Glowing Border Mask -->
    <div
      ref="borderGlowRef"
      class="pointer-events-none absolute inset-0 z-10 rounded-[2rem] opacity-0 transition-opacity"
      style="
        padding: 1px;
        background: radial-gradient(320px circle at calc(var(--mouse-x, 0) * 1px) calc(var(--mouse-y, 0) * 1px), color-mix(in srgb, var(--accent-primary) 65%, transparent), transparent 75%);
        -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
        -webkit-mask-composite: xor;
        mask-composite: exclude;
      "
    />

    <!-- 3. Subtle Architectural Dot Grid Pattern -->
    <div
      class="pointer-events-none absolute inset-0 z-0 opacity-[0.03] transition-opacity duration-700 group-hover/card:opacity-[0.06]"
      style="background-image: radial-gradient(var(--accent-primary) 1px, transparent 1px); background-size: 20px 20px;"
    />

    <!-- 4. Ambient Static Orbs -->
    <div
      class="pointer-events-none absolute -right-24 -top-28 h-64 w-64 rounded-full bg-(--accent-primary)/[0.07] blur-3xl transition-transform duration-1000 ease-out group-hover/card:translate-x-4 group-hover/card:scale-125"
    />
    <div
      class="pointer-events-none absolute -bottom-32 -left-20 h-64 w-64 rounded-full bg-(--accent-primary)/[0.05] blur-3xl transition-transform duration-1000 ease-out group-hover/card:-translate-x-4 group-hover/card:scale-110"
    />

    <!-- 5. Kinetic Corner Crosshairs (4 corners rotate slightly on card hover) -->
    <span class="pointer-events-none absolute left-4 top-4 font-mono text-[10px] text-(--ink-muted)/25 transition-all duration-500 group-hover/card:rotate-90 group-hover/card:text-(--accent-primary)/60">+</span>
    <span class="pointer-events-none absolute bottom-4 left-4 font-mono text-[10px] text-(--ink-muted)/25 transition-all duration-500 group-hover/card:-rotate-90 group-hover/card:text-(--accent-primary)/60">+</span>
    <span class="pointer-events-none absolute bottom-4 right-4 font-mono text-[10px] text-(--ink-muted)/25 transition-all duration-500 group-hover/card:rotate-90 group-hover/card:text-(--accent-primary)/60">+</span>

    <!-- 6. Top-Right Interactive Editorial Tag (Text Roll Effect) -->
    <div
      class="pointer-events-none absolute right-7 top-7 z-20 hidden items-center gap-2 font-mono text-[10px] tracking-[0.25em] text-(--ink-muted)/50 transition-colors duration-300 group-hover/card:text-(--accent-primary) sm:flex"
      data-reveal
    >
      <span class="h-1.5 w-1.5 rounded-full bg-(--accent-primary)/40 transition-all duration-300 group-hover/card:scale-125 group-hover/card:bg-(--accent-primary)" />
      <div class="relative h-[14px] overflow-hidden">
        <div class="flex flex-col transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/card:-translate-y-1/2">
          <span class="leading-[14px]">T / 001 — PERSONAL</span>
          <span class="leading-[14px] text-(--accent-primary)">PROFILE // ACTIVE</span>
        </div>
      </div>
    </div>

    <!-- MAIN GRID -->
    <div class="relative z-10 grid gap-10 lg:grid-cols-12 lg:gap-0">
      <!-- COLUMN 01: ABOUT -->
      <div
        v-if="html"
        class="group/col relative lg:col-span-8 lg:pr-12"
      >
        <div
          class="mb-6 flex items-center gap-3.5"
          data-reveal
        >

          <div>
            <p class="font-mono text-[10px] uppercase tracking-[0.24em] text-(--accent-primary) transition-transform duration-300 group-hover/col:translate-x-1">
              The introduction
            </p>
            <p class="mt-0.5 text-[10px] text-(--ink-muted) transition-colors duration-300 group-hover/col:text-(--ink-primary)">
              A little more about me
            </p>
          </div>
        </div>

        <div
          class="tara-prose relative z-10 max-w-2xl transition-transform duration-500 ease-out group-hover/col:translate-x-0.5"
          data-reveal
          v-html="html"
        />

        <!-- Bottom Signature with Kinetic Line -->
        <div
          class="mt-8 flex items-center gap-3"
          data-reveal
        >
          <span class="h-px w-8 bg-(--accent-primary)/50 transition-all duration-500 ease-out group-hover/col:w-16 group-hover/col:bg-(--accent-primary)" />
          <span class="font-mono text-[9px] uppercase tracking-[0.2em] text-(--ink-muted) transition-colors duration-300 group-hover/col:text-(--accent-primary)">
            Beyond the pixels
          </span>
        </div>
      </div>

      <!-- COLUMN 02: SOCIAL LINKS -->
      <div
        v-if="hasLinks"
        class="group/social relative lg:col-span-4 lg:pl-12"
        :class="html ? 'lg:mt-0' : 'lg:col-span-12'"
      >
        <!-- Animated Vertical Divider + Cursor-Following Laser Beam -->
        <div
          v-if="html"
          ref="dividerRef"
          class="absolute bottom-0 left-0 top-0 hidden w-px overflow-hidden bg-gradient-to-b from-(--accent-primary)/0 via-(--accent-primary)/30 to-(--accent-primary)/0 lg:block"
        >
          <div
            ref="dividerBeamRef"
            class="h-24 w-full -translate-y-12 bg-gradient-to-b from-transparent via-(--accent-primary) to-transparent opacity-0 transition-opacity duration-300 group-hover/card:opacity-100"
          />
        </div>

        <div
          class="mb-6 flex items-center gap-3.5"
          data-reveal
        >

          <div>
            <p class="font-mono text-[10px] uppercase tracking-[0.24em] text-(--accent-primary) transition-transform duration-300 group-hover/social:translate-x-1">
              Find me elsewhere
            </p>
            <p class="mt-0.5 text-[10px] text-(--ink-muted)">
              Let's connect & create
            </p>
          </div>
        </div>

        <div
          data-reveal
          class="relative transition-transform duration-500 ease-out group-hover/social:translate-x-0.5"
        >
          <PublicHeroSocialLinks :links="links" />
        </div>

        <!-- Interactive Status Footer -->
        <div
          class="mt-8 inline-flex items-center gap-2.5 rounded-full border border-transparent px-2.5 py-1 -ml-2.5 transition-all duration-300 group-hover/social:border-(--accent-primary)/20 group-hover/social:bg-(--accent-primary)/[0.05]"
          data-reveal
        >
          <span class="relative flex h-2 w-2">
            <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-(--accent-primary) opacity-40" />
            <span class="relative inline-flex h-2 w-2 rounded-full bg-(--accent-primary)" />
          </span>

          <span class="font-mono text-[9px] uppercase tracking-[0.18em] text-(--ink-muted) transition-colors duration-300 group-hover/social:text-(--accent-primary)">
            Open to meaningful connections
          </span>
        </div>
      </div>
    </div>

    <!-- Bottom Shimmer Beam -->
    <div class="pointer-events-none absolute bottom-0 left-8 right-8 h-px overflow-hidden">
      <div class="h-full w-1/3 bg-gradient-to-r from-transparent via-(--accent-primary)/60 to-transparent transition-transform duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/card:translate-x-[200%]" />
    </div>
  </section>
</template>