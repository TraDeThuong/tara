<script setup lang="ts">
import gsap from 'gsap';

interface NavLinkItem {
  id: string;
  label: string;
  code: string;
  to: string;
  sectionId?: string;
  routePrefix?: string;
}

const navLinks: NavLinkItem[] = [
  { id: 'about', label: 'About', code: '01', to: '/#about', sectionId: 'about' },
  { id: 'skills', label: 'Skills', code: '02', to: '/#skills', sectionId: 'skills' },
  { id: 'experience', label: 'Experience', code: '03', to: '/#experience', sectionId: 'experience' },
  {
    id: 'projects',
    label: 'Projects',
    code: '04',
    to: '/#projects',
    sectionId: 'projects',
    routePrefix: '/projects',
  },
  { id: 'education', label: 'Education', code: '05', to: '/#education', sectionId: 'education' },
  {
    id: 'certifications',
    label: 'Certifications',
    code: '06',
    to: '/#certifications',
    sectionId: 'certifications',
  },
  { id: 'contact', label: 'Contact', code: '07', to: '/#contact', sectionId: 'contact' },
  { id: 'journal', label: 'Journal', code: '08', to: '/journal', routePrefix: '/journal' },
];

const route = useRoute();
const activeId = ref<string | null>(null);
const hoveredId = ref<string | null>(null);
const isMobileMenuOpen = ref(false);

// GSAP element refs
const navContainerRef = ref<HTMLElement | null>(null);
const linkRefs = ref<Record<string, HTMLElement>>({});
const laserPillRef = ref<HTMLElement | null>(null);
const brandRef = ref<HTMLElement | null>(null);
const coreDiamondRef = ref<HTMLElement | null>(null);
const mobileDrawerRef = ref<HTMLElement | null>(null);

let observer: IntersectionObserver | null = null;
let gsapCtx: gsap.Context | null = null;

// Store ref for each link item
function setLinkRef(el: unknown, id: string) {
  if (el) {
    // NuxtLink renders a component instance; grab its underlying $el
    const domEl = (el as ComponentPublicInstance)?.$el || (el as HTMLElement);
    if (domEl) linkRefs.value[id] = domEl;
  }
}

// 1. Laser Pill slides to the active or hovered item
function moveLaserTo(targetId: string | null) {
  const pill = laserPillRef.value;
  if (!pill) return;

  if (!targetId || !linkRefs.value[targetId]) {
    gsap.to(pill, {
      opacity: 0,
      scaleX: 0.4,
      duration: 0.25,
      ease: 'power2.out',
    });
    return;
  }

  const targetEl = linkRefs.value[targetId];
  gsap.to(pill, {
    x: targetEl.offsetLeft,
    width: targetEl.offsetWidth,
    opacity: 1,
    scaleX: 1,
    duration: 0.45,
    ease: 'expo.out',
  });
}

// Track activeId and hoveredId changes to drive the Laser Pill
watch([activeId, hoveredId], ([newActive, newHover]) => {
  moveLaserTo(newHover || newActive);
});

// 2. Cyber Scramble text effect on link hover
const scrambleChars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/_#';
function handleLinkHover(id: string, originalLabel: string, event: MouseEvent) {
  hoveredId.value = id;
  const target = (event.currentTarget as HTMLElement).querySelector('.nav-label');
  if (!target) return;

  let iteration = 0;
  const interval = setInterval(() => {
    target.textContent = originalLabel
      .split('')
      .map((char, index) => {
        if (char === ' ') return ' ';
        if (index < iteration) return originalLabel[index];
        return scrambleChars[Math.floor(Math.random() * scrambleChars.length)];
      })
      .join('');

    if (iteration >= originalLabel.length) {
      clearInterval(interval);
      target.textContent = originalLabel;
    }
    iteration += 1 / 2;
  }, 22);
}

// 3. Magnetic effect for the Brand Logo
// Reusable quickTo setters (each call restarts from the current value) instead of a new tween per mousemove.
type QuickSetter = (value: number) => void;
let brandXTo: QuickSetter | null = null;
let brandYTo: QuickSetter | null = null;
let diamondRotateTo: QuickSetter | null = null;
let diamondScaleTo: QuickSetter | null = null;
let brandLeaveTweens: gsap.core.Tween[] = [];

function handleBrandMouseMove(e: MouseEvent) {
  if (!brandRef.value) return;
  const rect = brandRef.value.getBoundingClientRect();
  const relX = e.clientX - rect.left - rect.width / 2;
  const relY = e.clientY - rect.top - rect.height / 2;

  brandLeaveTweens.forEach((tween) => tween.kill());
  brandLeaveTweens = [];

  brandXTo ??= gsap.quickTo(brandRef.value, 'x', { duration: 0.3, ease: 'power2.out' });
  brandYTo ??= gsap.quickTo(brandRef.value, 'y', { duration: 0.3, ease: 'power2.out' });
  brandXTo(relX * 0.25);
  brandYTo(relY * 0.25);

  if (coreDiamondRef.value) {
    diamondRotateTo ??= gsap.quickTo(coreDiamondRef.value, 'rotation', { duration: 0.5, ease: 'back.out(2)' });
    diamondScaleTo ??= gsap.quickTo(coreDiamondRef.value, 'scale', { duration: 0.5, ease: 'back.out(2)' });
    diamondRotateTo(225);
    diamondScaleTo(1.2);
  }
}

function handleBrandMouseLeave() {
  if (!brandRef.value) return;
  brandLeaveTweens = [
    gsap.to(brandRef.value, {
      x: 0,
      y: 0,
      duration: 0.6,
      ease: 'elastic.out(1, 0.4)',
    }),
  ];

  if (coreDiamondRef.value) {
    brandLeaveTweens.push(
      gsap.to(coreDiamondRef.value, {
        rotation: 45,
        scale: 1,
        duration: 0.5,
        ease: 'power3.out',
      }),
    );
  }
}

// 4. Toggle Mobile Drawer with GSAP Stagger
watch(isMobileMenuOpen, async (open) => {
  await nextTick();
  if (!mobileDrawerRef.value) return;

  if (open) {
    gsap.fromTo(
      mobileDrawerRef.value,
      { height: 0, opacity: 0 },
      { height: 'auto', opacity: 1, duration: 0.35, ease: 'power3.out' }
    );
    gsap.fromTo(
      '.mobile-nav-item',
      { x: -16, opacity: 0 },
      { x: 0, opacity: 1, duration: 0.3, stagger: 0.04, ease: 'power2.out', delay: 0.08 }
    );
  } else {
    gsap.to(mobileDrawerRef.value, {
      height: 0,
      opacity: 0,
      duration: 0.25,
      ease: 'power2.in',
    });
  }
});

// Sync active section on `/` or active route prefix on dedicated pages (`/projects`, `/journal`).
function observeSections() {
  observer?.disconnect();

  const matchedRoute = navLinks.find(
    (link) => link.routePrefix && route.path.startsWith(link.routePrefix),
  );
  if (matchedRoute) {
    activeId.value = matchedRoute.id;
    nextTick(() => moveLaserTo(hoveredId.value || activeId.value));
    return;
  }

  activeId.value = null;
  if (route.path !== '/') {
    nextTick(() => moveLaserTo(hoveredId.value || activeId.value));
    return;
  }

  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) activeId.value = entry.target.id;
      }
    },
    { rootMargin: '-40% 0px -55% 0px' },
  );

  for (const link of navLinks) {
    if (!link.sectionId) continue;
    const el = document.getElementById(link.sectionId);
    if (el) observer.observe(el);
  }
}

onMounted(() => {
  nextTick(observeSections);

  gsapCtx = gsap.context(() => {
    // Entrance animation: elements ignite like an overhead luminaire booting up
    gsap.from('.lamp-stagger', {
      y: -14,
      opacity: 0,
      duration: 0.6,
      stagger: 0.08,
      ease: 'power3.out',
      clearProps: 'transform',
    });

    // Ambient energy pulse for the 4 processor pins
    gsap.to('.cpu-pin', {
      opacity: 0.25,
      scale: 0.7,
      duration: 0.8,
      repeat: -1,
      yoyo: true,
      stagger: {
        each: 0.2,
        from: 'random',
      },
      ease: 'sine.inOut',
    });
  });
});

watch(() => route.path, () => {
  isMobileMenuOpen.value = false;
  nextTick(observeSections);
});

onBeforeUnmount(() => {
  observer?.disconnect();
  gsapCtx?.revert();
});
</script>

<template>
  <UiLampBar housing-class="mx-auto w-full max-w-6xl">
    <div class="relative flex w-full items-center justify-between">
      <!-- Brand: Magnetic Processor-Core Emblem -->
      <div
        ref="brandRef"
        class="lamp-stagger relative z-10"
        @mousemove="handleBrandMouseMove"
        @mouseleave="handleBrandMouseLeave"
      >
        <NuxtLink
          to="/"
          class="group/brand inline-flex items-center gap-3 font-display text-sm font-bold tracking-[0.16em] text-(--ink-primary)"
        >
          <span
            class="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-(--glass-border-accent) bg-(--glass-bg-strong) shadow-[inset_0_0_12px_var(--accent-glow),0_0_15px_-5px_var(--accent-primary)] transition-colors duration-300 group-hover/brand:border-(--accent-primary)"
            aria-hidden="true"
          >
            <!-- Ultra-thin radar sweep ring inside the chip -->
            <span
              class="absolute inset-1 rounded-lg border border-dashed border-(--accent-primary)/25 animate-[spin_10s_linear_infinite]"
            />
            <!-- Diamond core -->
            <span
              ref="coreDiamondRef"
              class="h-2.5 w-2.5 rotate-45 rounded-[2px] bg-gradient-to-br from-(--accent-primary) to-(--accent-secondary) shadow-[0_0_10px_var(--accent-primary)]"
            />
            <!-- 4 circuit pins -->
            <span class="cpu-pin absolute top-1.5 left-1.5 h-0.5 w-0.5 rounded-full bg-(--accent-primary)" />
            <span class="cpu-pin absolute top-1.5 right-1.5 h-0.5 w-0.5 rounded-full bg-(--accent-primary)" />
            <span class="cpu-pin absolute bottom-1.5 left-1.5 h-0.5 w-0.5 rounded-full bg-(--accent-primary)" />
            <span class="cpu-pin absolute bottom-1.5 right-1.5 h-0.5 w-0.5 rounded-full bg-(--accent-primary)" />
          </span>

          <span class="flex flex-col">
            <span class="flex items-center gap-1.5 leading-none">
              TARA
              <span
                class="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-(--status-success) shadow-[0_0_8px_var(--status-success)]"
                aria-hidden="true"
              />
            </span>
            <span class="mt-0.5 font-mono text-[9px] font-normal tracking-[0.2em] text-(--ink-secondary) opacity-70">
              SYS.ONLINE
            </span>
          </span>
        </NuxtLink>
      </div>

      <!-- Desktop Navigation with Sliding Laser Pill -->
      <nav
        ref="navContainerRef"
        aria-label="Primary navigation"
        class="lamp-stagger relative z-10 hidden items-center gap-1 rounded-xl border border-(--glass-border)/60 bg-(--surface-subtle)/60 p-1 backdrop-blur-md md:flex"
        @mouseleave="hoveredId = null"
      >
        <!-- Physical sliding Laser Pill (Controlled by GSAP) -->
        <div
          ref="laserPillRef"
          aria-hidden="true"
          class="pointer-events-none absolute top-1 bottom-1 left-0 rounded-lg border border-(--glass-border-accent) bg-(--accent-primary)/12 opacity-0 shadow-[inset_0_0_16px_-2px_var(--accent-glow)]"
        >
          <!-- Glowing laser beam along the bottom edge of the Pill -->
          <span
            class="absolute -bottom-px left-1/2 h-[2px] w-3/5 -translate-x-1/2 rounded-full bg-(--accent-primary) shadow-[0_0_12px_2px_var(--accent-primary)]"
          />
        </div>

        <NuxtLink
          v-for="link in navLinks"
          :key="link.id"
          :ref="(el) => setLinkRef(el, link.id)"
          :to="link.to"
          :aria-current="activeId === link.id ? (link.routePrefix ? 'page' : 'location') : undefined"
          class="group relative z-10 flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium tracking-wide transition-colors duration-200"
          :class="
            activeId === link.id || hoveredId === link.id
              ? 'text-(--accent-primary)'
              : 'text-(--ink-secondary) hover:text-(--ink-primary)'
          "
          @mouseenter="(e) => handleLinkHover(link.id, link.label, e)"
        >
          <span
            class="font-mono text-[9px] opacity-40 transition-opacity group-hover:opacity-100"
            :class="{ 'text-(--accent-primary) opacity-90': activeId === link.id }"
          >
            {{ link.code }}
          </span>
          <span class="nav-label">{{ link.label }}</span>
        </NuxtLink>
      </nav>

      <!-- Right Actions + Mobile Menu Trigger -->
      <div class="lamp-stagger relative z-10 flex items-center gap-2">
        <UiThemeToggle />

        <UiCrystalButton to="/admin/login" variant="glass" size="sm" class="hidden sm:inline-flex">
          Admin
        </UiCrystalButton>

        <!-- Mobile menu toggle button -->
        <button
          type="button"
          :aria-expanded="isMobileMenuOpen"
          aria-label="Toggle navigation menu"
          class="flex h-8 w-8 items-center justify-center rounded-lg border border-(--glass-border) bg-(--glass-bg) text-(--ink-primary) transition hover:border-(--glass-border-accent) md:hidden"
          @click="isMobileMenuOpen = !isMobileMenuOpen"
        >
          <span class="relative flex h-3.5 w-4 flex-col justify-between">
            <span
              class="h-[1.5px] w-full rounded-full bg-current transition-transform duration-300"
              :class="isMobileMenuOpen ? 'translate-y-[6px] rotate-45' : ''"
            />
            <span
              class="h-[1.5px] w-full rounded-full bg-current transition-opacity duration-200"
              :class="isMobileMenuOpen ? 'opacity-0' : 'opacity-100'"
            />
            <span
              class="h-[1.5px] w-full rounded-full bg-current transition-transform duration-300"
              :class="isMobileMenuOpen ? '-translate-y-[6.5px] -rotate-45' : ''"
            />
          </span>
        </button>
      </div>
    </div>

    <!-- Mobile Navigation Drawer -->
    <div
      v-show="isMobileMenuOpen"
      ref="mobileDrawerRef"
      class="overflow-hidden md:hidden"
    >
      <nav
        aria-label="Mobile navigation"
        class="mt-3 flex flex-col gap-1 border-t border-(--glass-border)/60 pt-3 pb-1"
      >
        <NuxtLink
          v-for="link in navLinks"
          :key="link.id"
          :to="link.to"
          class="mobile-nav-item flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium tracking-wider transition-colors"
          :class="
            activeId === link.id
              ? 'border-(--glass-border-accent) bg-(--accent-primary)/12 text-(--accent-primary)'
              : 'border-transparent text-(--ink-secondary) hover:bg-(--glass-bg) hover:text-(--ink-primary)'
          "
          @click="isMobileMenuOpen = false"
        >
          <span class="flex items-center gap-2.5">
            <span class="font-mono text-[10px] opacity-50">{{ link.code }}</span>
            <span>{{ link.label }}</span>
          </span>
          <span
            v-if="activeId === link.id"
            class="h-1.5 w-1.5 rounded-full bg-(--accent-primary) shadow-[0_0_8px_var(--accent-primary)]"
          />
        </NuxtLink>

        <div class="mobile-nav-item mt-2 pt-2 border-t border-(--glass-border)/40 sm:hidden">
          <UiCrystalButton to="/admin/login" variant="glass" size="sm" class="w-full justify-center">
            Admin Portal
          </UiCrystalButton>
        </div>
      </nav>
    </div>
  </UiLampBar>
</template>