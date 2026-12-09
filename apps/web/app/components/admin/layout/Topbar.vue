<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

const headerRef = ref<HTMLElement | null>(null)
const containerRef = ref<HTMLElement | null>(null)
const scanlineRef = ref<HTMLElement | null>(null)
const progressRef = ref<HTMLElement | null>(null)
const pulseDotRef = ref<HTMLElement | null>(null)
const tubeBulbRef = ref<HTMLElement | null>(null)
const lightBeamRef = ref<HTMLElement | null>(null)
const dustCanvasRef = ref<HTMLCanvasElement | null>(null)

// Title = active navigation item (Overview, Skills, ...)
const navItems = useAdminNav()
const route = useRoute()
const pageTitle = computed(() => {
  const active = navItems.value.find((item) => item.active)
  if (active) return active.shortLabel ?? active.label
  if (route.path.startsWith('/admin/account')) return 'Account'
  return 'Workspace'
})
const displayTitle = ref(pageTitle.value)
const uptimeClock = ref('')

watch(pageTitle, (title) => {
  if (scrambleInterval) clearInterval(scrambleInterval)
  displayTitle.value = title
})

let ctx: gsap.Context
let mm: gsap.MatchMedia | null = null
let scrambleInterval: ReturnType<typeof setInterval> | null = null
let clockInterval: ReturnType<typeof setInterval> | null = null
let dustAnimFrameId: number | null = null
let resizeObserver: ResizeObserver | null = null
let contentObserver: ResizeObserver | null = null
let contentRefreshTimer: ReturnType<typeof setTimeout> | undefined
let themeObserver: MutationObserver | null = null
let visibilityCleanup: (() => void) | null = null

// 1. Scramble text effect on Workspace title hover
const triggerTitleScramble = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/_-'
  const target = pageTitle.value
  let iteration = 0

  if (scrambleInterval) clearInterval(scrambleInterval)

  scrambleInterval = setInterval(() => {
    displayTitle.value = target
      .split('')
      .map((char, idx) => {
        if (char === ' ') return ' '
        if (idx < iteration) return target[idx]
        return chars[Math.floor(Math.random() * chars.length)]
      })
      .join('')

    if (iteration >= target.length) {
      if (scrambleInterval) clearInterval(scrambleInterval)
      displayTitle.value = target
    }
    iteration += 1 / 2
  }, 24)
}

// 3. Spotlight on lamp housing & subtle light beam tilt following the cursor
const handleMouseMove = (e: MouseEvent) => {
  if (!containerRef.value) return
  const rect = containerRef.value.getBoundingClientRect()
  const relX = e.clientX - rect.left
  const relY = e.clientY - rect.top
  const ratioX = (relX / rect.width - 0.5) * 2 // -1 to 1

  containerRef.value.style.setProperty('--mouse-x', `${relX}px`)
  containerRef.value.style.setProperty('--mouse-y', `${relY}px`)

  if (lightBeamRef.value) {
    gsap.to(lightBeamRef.value, {
      skewX: `${-ratioX * 2.5}deg`,
      x: ratioX * 10,
      duration: 0.6,
      ease: 'power2.out'
    })
  }
}

const handleMouseLeave = () => {
  if (lightBeamRef.value) {
    gsap.to(lightBeamRef.value, {
      skewX: '0deg',
      x: 0,
      duration: 0.8,
      ease: 'power2.out'
    })
  }
}

// HUD clock
const updateClock = () => {
  const now = new Date()
  uptimeClock.value = now.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}

interface DustParticle {
  x: number
  y: number
  radius: number
  vx: number
  vy: number
  baseAlpha: number
  phase: number
  twinkleSpeed: number
  driftAmp: number
  driftFreq: number
  hue: 'white' | 'cyan' | 'sky'
}

// ============================================================================
// 4. FLOATING VOLUMETRIC DUST MOTES UNDER THE LAMP BEAM
// ============================================================================
const initDustParticles = () => {
  const canvas = dustCanvasRef.value
  if (!canvas) return
  const canvasCtx = canvas.getContext('2d')
  if (!canvasCtx) return

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (prefersReduced) return

  let width = 0
  let height = 0
  const dpr = Math.min(window.devicePixelRatio || 1, 2)

  const syncSize = () => {
    const parent = canvas.parentElement
    if (!parent) return
    width = parent.clientWidth
    height = parent.clientHeight
    canvas.width = width * dpr
    canvas.height = height * dpr
    canvasCtx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  syncSize()
  resizeObserver = new ResizeObserver(syncSize)
  if (canvas.parentElement) resizeObserver.observe(canvas.parentElement)

  // Spawn 42 dust particles across varied sizes and depths
  const PARTICLE_COUNT = 42
  const hues: DustParticle['hue'][] = ['white', 'cyan', 'sky']

  const createParticle = (randomY = true): DustParticle => {
    const yRatio = randomY ? Math.random() : Math.random() * 0.25
    // Trapezoidal light cone: narrow at top (14% -> 86%), wider toward bottom (4% -> 96%)
    const leftEdge = width * (0.14 - 0.1 * yRatio)
    const rightEdge = width * (0.86 + 0.1 * yRatio)

    return {
      x: leftEdge + Math.random() * (rightEdge - leftEdge),
      y: yRatio * (height * 0.88),
      // Near particles larger (1.6px - 2.3px), distant motes tiny (0.6px - 1.3px)
      radius: 0.6 + Math.pow(Math.random(), 1.8) * 1.7,
      vx: (Math.random() - 0.5) * 0.18,
      // Drift upward gently from lamp thermal convection, with a few settling slowly
      vy: (Math.random() - 0.62) * 0.22,
      baseAlpha: 0.35 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.015 + Math.random() * 0.025,
      driftAmp: 0.15 + Math.random() * 0.35,
      driftFreq: 0.004 + Math.random() * 0.008,
      hue: hues[Math.floor(Math.random() * hues.length)] ?? 'white'
    }
  }

  const particles: DustParticle[] = Array.from({ length: PARTICLE_COUNT }, () =>
    createParticle(true)
  )

  let tick = 0

  const render = () => {
    tick += 1
    canvasCtx.clearRect(0, 0, width, height)

    // Only draw in Dark Mode to save GPU in Light Mode
    if (document.documentElement.classList.contains('dark') && width > 0 && height > 0) {
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i]
        if (!p) continue

        // Natural meandering motion along convection currents
        p.x += p.vx + Math.sin(tick * p.driftFreq + p.phase) * p.driftAmp
        p.y += p.vy + Math.cos(tick * p.driftFreq * 0.8 + p.phase) * (p.driftAmp * 0.5)

        // Compute light cone bounds at the particle's current height
        const yNorm = Math.max(0, Math.min(1, p.y / height))
        const leftBound = width * (0.14 - 0.1 * yNorm)
        const rightBound = width * (0.86 + 0.1 * yNorm)

        // Effective brightness depends on:
        // 1) Position within the cone (brightest near the top bulb, fading lower down)
        // 2) Natural twinkle rhythm
        const verticalFalloff = Math.pow(1 - yNorm, 1.35)
        const centerDist = Math.abs((p.x - width * 0.5) / ((rightBound - leftBound) * 0.5))
        const horizontalFalloff = Math.max(0, 1 - Math.pow(centerDist, 2.2))
        const twinkle = 0.65 + 0.35 * Math.sin(tick * p.twinkleSpeed + p.phase)

        const alpha = p.baseAlpha * verticalFalloff * horizontalFalloff * twinkle

        // Respawn particle if it exits the beam or reaches top/bottom bounds
        if (
          p.y < -6 ||
          p.y > height * 0.92 ||
          p.x < leftBound - 12 ||
          p.x > rightBound + 12
        ) {
          particles[i] = createParticle(true)
          continue
        }

        if (alpha <= 0.02) continue

        // Draw soft radial halo around the bright core
        const glowRadius = p.radius * 3.2
        const grad = canvasCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowRadius)

        if (p.hue === 'white') {
          grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`)
          grad.addColorStop(0.45, `rgba(224, 242, 254, ${alpha * 0.55})`)
          grad.addColorStop(1, 'rgba(186, 230, 253, 0)')
        } else if (p.hue === 'cyan') {
          grad.addColorStop(0, `rgba(240, 249, 255, ${alpha})`)
          grad.addColorStop(0.45, `rgba(103, 232, 249, ${alpha * 0.6})`)
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)')
        } else {
          grad.addColorStop(0, `rgba(224, 242, 254, ${alpha})`)
          grad.addColorStop(0.5, `rgba(125, 211, 252, ${alpha * 0.5})`)
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)')
        }

        canvasCtx.fillStyle = grad
        canvasCtx.beginPath()
        canvasCtx.arc(p.x, p.y, glowRadius, 0, Math.PI * 2)
        canvasCtx.fill()

        // Crisp bright core at center
        canvasCtx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, alpha * 1.35)})`
        canvasCtx.beginPath()
        canvasCtx.arc(p.x, p.y, p.radius * 0.55, 0, Math.PI * 2)
        canvasCtx.fill()
      }
    }

    const isDark = () => document.documentElement.classList.contains('dark')
    dustAnimFrameId = isDark() && !document.hidden ? requestAnimationFrame(render) : null
  }

  render()

  const resumeIfNeeded = () => {
    const isDark = document.documentElement.classList.contains('dark')
    if (isDark && !document.hidden && dustAnimFrameId === null) {
      dustAnimFrameId = requestAnimationFrame(render)
    } else if ((!isDark || document.hidden) && dustAnimFrameId !== null) {
      cancelAnimationFrame(dustAnimFrameId)
      dustAnimFrameId = null
    }
  }

  themeObserver = new MutationObserver(resumeIfNeeded)
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  document.addEventListener('visibilitychange', resumeIfNeeded)
  visibilityCleanup = () => document.removeEventListener('visibilitychange', resumeIfNeeded)
}

const stopDustParticles = () => {
  if (dustAnimFrameId !== null) cancelAnimationFrame(dustAnimFrameId)
  dustAnimFrameId = null
  themeObserver?.disconnect()
  themeObserver = null
  visibilityCleanup?.()
  visibilityCleanup = null
  resizeObserver?.disconnect()
  resizeObserver = null
}

onMounted(() => {
  updateClock()
  clockInterval = setInterval(updateClock, 1000)

  // Heavy effects (dust motes, scroll collapse) run only on desktop; mobile keeps a static topbar
  mm = gsap.matchMedia(headerRef.value!)
  mm.add('(min-width: 1024px)', () => {
    initDustParticles()

    const scroller = document.querySelector<HTMLElement>('[data-admin-scroller]') ?? window
    ScrollTrigger.create({
      scroller,
      start: 24,
      onEnter: () => {
        gsap.to(containerRef.value, { y: -4, duration: 0.25, ease: 'power2.out' })
        gsap.to(lightBeamRef.value, { opacity: 0.65, scaleY: 0.82, duration: 0.35 })
      },
      onLeaveBack: () => {
        gsap.to(containerRef.value, { y: 0, duration: 0.25, ease: 'power2.out' })
        gsap.to(lightBeamRef.value, { opacity: 1, scaleY: 1, duration: 0.35 })
      }
    })

    return stopDustParticles
  })

  ctx = gsap.context(() => {
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })

    // A. Luminaire fixture drops down from ceiling & ignites (Lamp Ignition)
    tl.from(containerRef.value, {
      y: -28,
      opacity: 0,
      scaleX: 0.95,
      duration: 0.75
    })
      .from(
        '.topbar-stagger',
        {
          y: -10,
          opacity: 0,
          stagger: 0.06,
          duration: 0.45
        },
        '-=0.45'
      )
      .fromTo(
        [tubeBulbRef.value, lightBeamRef.value],
        { opacity: 0 },
        {
          opacity: 1,
          duration: 0.55,
          keyframes: [
            { opacity: 0.25, duration: 0.06 },
            { opacity: 0.05, duration: 0.05 },
            { opacity: 0.85, duration: 0.08 },
            { opacity: 0.4, duration: 0.06 },
            { opacity: 1, duration: 0.3 }
          ]
        },
        '-=0.25'
      )
      .fromTo(
        scanlineRef.value,
        { xPercent: -100, opacity: 0.9 },
        { xPercent: 250, opacity: 0, duration: 1.0, ease: 'power2.inOut' },
        '-=0.5'
      )

    // B. Control Plane signal dot pulse
    gsap.to(pulseDotRef.value, {
      scale: 1.45,
      opacity: 0.4,
      repeat: -1,
      yoyo: true,
      duration: 1.2,
      ease: 'sine.inOut'
    })

    // Admin layout locks viewport height: content scrolls inside <main data-admin-scroller>, not window
    const scroller = document.querySelector<HTMLElement>('[data-admin-scroller]') ?? window

    // C. Page scroll progress bar
    gsap.fromTo(
      progressRef.value,
      { scaleX: 0 },
      {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: {
          scroller,
          start: 0,
          end: 'max',
          scrub: 0.15
        }
      }
    )

    // Content height changed (route switch, data load) -> refresh scroll progress end point
    const content = scroller instanceof HTMLElement ? scroller.firstElementChild : null
    if (content) {
      let lastContentHeight = content.scrollHeight
      contentObserver = new ResizeObserver(() => {
        const currentHeight = content.scrollHeight
        if (Math.abs(currentHeight - lastContentHeight) <= 8) return
        lastContentHeight = currentHeight
        clearTimeout(contentRefreshTimer)
        contentRefreshTimer = setTimeout(() => ScrollTrigger.refresh(), 250)
      })
      contentObserver.observe(content)
    }
  }, headerRef.value!)
})

onUnmounted(() => {
  ctx?.revert()
  mm?.revert()
  stopDustParticles()
  if (scrambleInterval) clearInterval(scrambleInterval)
  if (clockInterval) clearInterval(clockInterval)
  clearTimeout(contentRefreshTimer)
  contentObserver?.disconnect()
})
</script>

<template>
  <header
    ref="headerRef"
    class="sticky top-0 z-20 px-3 pt-2 sm:px-6 lg:px-8 lg:pt-3.5"
  >
    <!-- 2 Suspension cables hanging the luminaire from the ceiling edge (desktop) -->
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-x-0 top-0 mx-auto hidden max-w-5xl justify-between px-28 lg:flex"
    >
      <span class="lamp-cable h-4 w-[1.5px]" />
      <span class="lamp-cable h-4 w-[1.5px]" />
    </div>

    <!-- Luminaire Housing -->
    <div
      ref="containerRef"
      @mousemove="handleMouseMove"
      @mouseleave="handleMouseLeave"
      class="vip-topbar lamp-housing glass-panel-strong group relative z-10 flex h-12 items-center justify-between gap-3 overflow-visible rounded-xl px-3.5 sm:px-5 lg:h-14 lg:rounded-2xl"
    >
      <!-- Inner clip wrapper for aluminum housing surface effects -->
      <div class="pointer-events-none absolute inset-0 overflow-hidden rounded-xl lg:rounded-2xl">
        <div
          aria-hidden="true"
          class="absolute inset-x-6 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/35 to-transparent"
        />

        <!-- Mouse-following spotlight effect -->
        <div
          aria-hidden="true"
          class="absolute -inset-px opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style="
            background: radial-gradient(
              360px circle at var(--mouse-x, 50%) var(--mouse-y, 50%),
              color-mix(in srgb, var(--accent-primary) 18%, transparent),
              transparent 70%
            );
          "
        />

        <!-- Startup horizontal laser scanline -->
        <div
          ref="scanlineRef"
          aria-hidden="true"
          class="absolute inset-y-0 left-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-(--accent-primary)/25 to-transparent opacity-0"
        />

        <!-- Scroll progress bar hugging the bottom edge -->
        <div
          ref="progressRef"
          aria-hidden="true"
          style="transform: scaleX(0)"
          class="absolute bottom-0 left-0 h-[2px] w-full origin-left bg-gradient-to-r from-(--accent-primary) via-(--accent-secondary) to-(--accent-primary)"
        />
      </div>

      <!-- 4 hairline HUD corner brackets (desktop) -->
      <span aria-hidden="true" class="hud-corner top-1.5 left-2 hidden border-t border-l lg:block" />
      <span aria-hidden="true" class="hud-corner top-1.5 right-2 hidden border-t border-r lg:block" />
      <span aria-hidden="true" class="hud-corner bottom-1.5 left-2 hidden border-b border-l lg:block" />
      <span aria-hidden="true" class="hud-corner bottom-1.5 right-2 hidden border-b border-r lg:block" />

      <!-- Left: Page title -->
      <div class="topbar-stagger relative z-10 flex min-w-0 items-center gap-3.5">
        <div
          @mouseenter="triggerTitleScramble"
          class="flex min-w-0 items-center gap-3 select-none"
        >
          <div
            aria-hidden="true"
            class="h-5 w-[3px] shrink-0 rounded-full bg-gradient-to-b from-(--accent-primary) to-(--accent-secondary) lg:h-7"
          />

          <div class="min-w-0">
            <div class="hidden items-center gap-1.5 lg:flex">
              <span class="relative flex h-1.5 w-1.5 items-center justify-center">
                <span
                  ref="pulseDotRef"
                  class="absolute inset-0 rounded-full bg-(--accent-primary)"
                />
                <span class="relative h-1.5 w-1.5 rounded-full bg-(--accent-primary)" />
              </span>
              <p class="font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-(--accent-primary)">
                Admin Control Plane
              </p>
            </div>

            <p class="truncate font-display text-sm font-bold tracking-wide text-(--ink-primary)">
              {{ displayTitle }}
            </p>
          </div>
        </div>
      </div>

      <!-- Center: Telemetry Status Pill -->
      <div
        class="topbar-stagger hidden items-center gap-2.5 rounded-full border border-(--glass-border) bg-(--glass-bg)/60 px-3 py-1 text-[11px] font-mono text-(--ink-primary)/75 backdrop-blur-md xl:flex"
      >
        <span class="inline-flex items-center gap-1.5 text-emerald-400">
          <span class="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
          <span class="font-semibold tracking-wider">SYNCED</span>
        </span>
        <span class="opacity-25">/</span>
        <span class="tabular-nums opacity-85">{{ uptimeClock || '00:00:00' }}</span>
        <span class="opacity-25">/</span>
        <span class="tracking-wider text-(--accent-primary)">SECURE</span>
      </div>

      <!-- Right: Theme Toggle & Public Site Button (desktop; mobile controls live in Account sheet) -->
      <div class="topbar-stagger relative z-10 hidden items-center gap-2.5 lg:flex">
        <UiThemeToggle />

        <UiCrystalButton
          to="/"
          variant="glass"
          size="sm"
          class="group/btn relative overflow-hidden"
        >
          <span class="relative z-10 flex items-center gap-1.5">
            <span>Public Site</span>
            <span
              aria-hidden="true"
              class="inline-block transition-transform duration-300 group-hover/btn:translate-x-0.5 group-hover/btn:-translate-y-0.5"
            >
              ↗
            </span>
          </span>
        </UiCrystalButton>
      </div>

      <!-- Baffle slot & LED tube mounted flush along the bottom of the Topbar housing -->
      <div
        ref="tubeBulbRef"
        aria-hidden="true"
        class="lamp-emitter-assembly pointer-events-none absolute -bottom-[5px] left-1/2 z-20 hidden w-[78%] lg:flex -translate-x-1/2 flex-col items-center"
      >
        <div class="lamp-baffle h-[4px] w-full rounded-b-full" />
        <div class="lamp-tube-core -mt-[3px] h-[4px] w-[96%] rounded-full" />
      </div>
    </div>

    <!-- Volumetric downlight beam projecting from the luminaire into the workspace below -->
    <div
      ref="lightBeamRef"
      aria-hidden="true"
      class="topbar-downlight pointer-events-none absolute top-[calc(100%-2px)] inset-x-0 z-0 mx-auto hidden h-[220px] lg:block max-w-[1440px] origin-top select-none"
    >
      <!-- Layer 1: Wide ambient scatter halo -->
      <div class="light-layer-ambient absolute inset-0" />

      <!-- Layer 2: Soft trapezoidal main light cone -->
      <div class="light-layer-cone absolute inset-0" />

      <!-- Layer 3: Concentrated hotspot directly beneath the tube -->
      <div class="light-layer-hotspot absolute inset-x-0 top-0 h-[84px]" />

      <!-- Layer 4: Subtle vertical light rays -->
      <div class="light-layer-rays absolute inset-0" />

      <!-- Layer 5: Floating volumetric dust motes canvas -->
      <canvas
        ref="dustCanvasRef"
        class="light-dust-canvas absolute inset-0 h-full w-full"
      />
    </div>
  </header>
</template>

<style scoped>
.vip-topbar {
  box-shadow:
    0 12px 32px -10px rgba(0, 0, 0, 0.28),
    inset 0 1px 0 0 rgba(255, 255, 255, 0.16);
}

.hud-corner {
  position: absolute;
  width: 5px;
  height: 5px;
  border-color: color-mix(in srgb, var(--accent-primary) 40%, transparent);
  pointer-events: none;
  transition: border-color 0.25s ease;
}

.vip-topbar:hover .hud-corner {
  border-color: var(--accent-primary);
}

/* Ceiling suspension cables */
.lamp-cable {
  background: linear-gradient(to bottom, rgba(148, 163, 184, 0.15), rgba(148, 163, 184, 0.55));
}

/* Lamp baffle housing */
.lamp-baffle {
  background: linear-gradient(
    90deg,
    transparent,
    rgba(15, 23, 42, 0.85) 12%,
    rgba(15, 23, 42, 0.85) 88%,
    transparent
  );
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
}

/* White-cyan LED tube core */
.lamp-tube-core {
  background: linear-gradient(
    90deg,
    transparent 0%,
    rgba(56, 189, 248, 0.85) 10%,
    #e0f2fe 30%,
    #ffffff 50%,
    #e0f2fe 70%,
    rgba(56, 189, 248, 0.85) 90%,
    transparent 100%
  );
  box-shadow:
    0 0 8px 1px rgba(255, 255, 255, 0.9),
    0 2px 18px 3px rgba(103, 232, 249, 0.85),
    0 6px 36px 8px rgba(56, 189, 248, 0.5);
}

/* ============================================================================
   VOLUMETRIC DOWNLIGHT SYSTEM (DARK MODE)
   ============================================================================ */

.light-layer-ambient {
  background: radial-gradient(
    65% 85% at 50% 0%,
    rgba(41, 199, 255, 0.10) 0%,
    rgba(145, 113, 255, 0.04) 48%,
    transparent 82%
  );
}

.light-layer-cone {
  clip-path: polygon(11% 0%, 89% 0%, 100% 100%, 0% 100%);
  background: linear-gradient(
    to bottom,
    rgba(56, 189, 248, 0.13) 0%,
    rgba(41, 199, 255, 0.06) 28%,
    rgba(41, 199, 255, 0.015) 62%,
    transparent 94%
  );
  mask-image: linear-gradient(
    90deg,
    transparent 0%,
    rgba(0, 0, 0, 0.75) 14%,
    #000 30%,
    #000 70%,
    rgba(0, 0, 0, 0.75) 86%,
    transparent 100%
  );
  -webkit-mask-image: linear-gradient(
    90deg,
    transparent 0%,
    rgba(0, 0, 0, 0.75) 14%,
    #000 30%,
    #000 70%,
    rgba(0, 0, 0, 0.75) 86%,
    transparent 100%
  );
}

.light-layer-hotspot {
  background: radial-gradient(
    42% 95% at 50% 0%,
    rgba(240, 249, 255, 0.16) 0%,
    rgba(34, 211, 238, 0.09) 42%,
    transparent 82%
  );
}

.light-layer-rays {
  clip-path: polygon(13% 0%, 87% 0%, 97% 100%, 3% 100%);
  background: repeating-linear-gradient(
    90deg,
    transparent 0px,
    rgba(224, 242, 254, 0.03) 12px,
    transparent 26px,
    rgba(34, 211, 238, 0.025) 42px,
    transparent 60px
  );
  mask-image: linear-gradient(to bottom, #000 0%, rgba(0, 0, 0, 0.45) 45%, transparent 90%);
  -webkit-mask-image: linear-gradient(to bottom, #000 0%, rgba(0, 0, 0, 0.45) 45%, transparent 90%);
}
</style>

<style>
.lamp-emitter-assembly,
.topbar-downlight {
  opacity: 0;
  visibility: hidden;
  transition:
    opacity 0.35s ease,
    visibility 0.35s ease;
}

html.dark .lamp-emitter-assembly,
html.dark .topbar-downlight {
  opacity: 1;
  visibility: visible;
}

html.dark .lamp-housing {
  border-bottom-color: rgba(125, 211, 252, 0.45) !important;
  box-shadow:
    0 14px 36px -8px rgba(0, 0, 0, 0.65),
    0 4px 20px -2px rgba(56, 189, 248, 0.25),
    inset 0 -1px 1px 0 rgba(224, 242, 254, 0.45),
    inset 0 1px 0 0 rgba(255, 255, 255, 0.12);
}
</style>