<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import gsap from 'gsap'

// Reusable admin hero header. Defaults render the Overview page; other admin pages
// (e.g. Skills) pass their own copy and replace the CTA row through the `actions` slot.
const props = withDefaults(
  defineProps<{
    statusLabel?: string
    eyebrow?: string
    title?: string
    titleAccent?: string
    description?: string
    /** Shorter variant for list pages: hides status badges, smaller title and padding. */
    compact?: boolean
  }>(),
  {
    statusLabel: 'ADMIN CMS ACTIVE',
    eyebrow: 'SPATIAL CORE // v2.6',
    title: 'Portfolio Overview',
    titleAccent: '& Identity Core',
    description:
      'Orchestrate your public profile, inspect live deployment telemetry, and keep every portfolio artifact synchronized across the edge.',
    compact: false
  }
)

const stageRef = ref<HTMLElement | null>(null)
const cardRef = ref<HTMLElement | null>(null)
const prismNotchRef = ref<HTMLElement | null>(null)
const magneticBtnRef = ref<HTMLElement | null>(null)
const gyroCanvasRef = ref<HTMLCanvasElement | null>(null)
const latencyRef = ref<HTMLElement | null>(null)

let ctx: gsap.Context
let animFrameId: number | null = null
let resizeObserver: ResizeObserver | null = null

const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, hovering: false }

const handleMouseMove = (e: MouseEvent) => {
  if (!stageRef.value || !cardRef.value) return
  const rect = stageRef.value.getBoundingClientRect()
  const relX = e.clientX - rect.left
  const relY = e.clientY - rect.top

  pointer.targetX = (relX / rect.width - 0.5) * 2
  pointer.targetY = (relY / rect.height - 0.5) * 2
  pointer.hovering = true

  stageRef.value.style.setProperty('--mx', `${relX}px`)
  stageRef.value.style.setProperty('--my', `${relY}px`)

  gsap.to(cardRef.value, {
    rotateY: pointer.targetX * 1.8,
    rotateX: -pointer.targetY * 2,
    duration: 0.5,
    ease: 'power2.out',
    transformPerspective: 1400
  })

  if (prismNotchRef.value) {
    gsap.to(prismNotchRef.value, {
      x: pointer.targetX * 55,
      duration: 0.45,
      ease: 'power2.out'
    })
  }
}

const handleMouseLeave = () => {
  pointer.targetX = 0
  pointer.targetY = 0
  pointer.hovering = false

  if (cardRef.value) {
    gsap.to(cardRef.value, {
      rotateY: 0,
      rotateX: 0,
      duration: 0.85,
      ease: 'elastic.out(1, 0.6)'
    })
  }

  if (prismNotchRef.value) {
    gsap.to(prismNotchRef.value, {
      x: 0,
      duration: 0.8,
      ease: 'power3.out'
    })
  }
}

const handleMagneticMove = (e: MouseEvent) => {
  if (!magneticBtnRef.value) return
  const rect = magneticBtnRef.value.getBoundingClientRect()
  const dx = e.clientX - (rect.left + rect.width / 2)
  const dy = e.clientY - (rect.top + rect.height / 2)
  gsap.to(magneticBtnRef.value, {
    x: dx * 0.22,
    y: dy * 0.28,
    duration: 0.3,
    ease: 'power2.out'
  })
}

const handleMagneticLeave = () => {
  if (!magneticBtnRef.value) return
  gsap.to(magneticBtnRef.value, {
    x: 0,
    y: 0,
    duration: 0.6,
    ease: 'elastic.out(1, 0.5)'
  })
}

// ============================================================================
// 3D HOLOGRAPHIC GYROSCOPE — EDGE-BLEED RIGHT ANCHOR
// ============================================================================
const initHologramCore = () => {
  const canvas = gyroCanvasRef.value
  if (!canvas) return
  const c = canvas.getContext('2d')
  if (!c) return

  let w = 0
  let h = 0
  const dpr = Math.min(window.devicePixelRatio || 1, 2)

  const syncSize = () => {
    const parent = canvas.parentElement
    if (!parent) return
    w = parent.clientWidth
    h = parent.clientHeight
    canvas.width = w * dpr
    canvas.height = h * dpr
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  syncSize()
  resizeObserver = new ResizeObserver(syncSize)
  if (canvas.parentElement) resizeObserver.observe(canvas.parentElement)

  const orbitNodes = Array.from({ length: 24 }, (_, i) => ({
    angle: (i / 24) * Math.PI * 2,
    ring: i % 3,
    speed: (0.008 + (i % 5) * 0.0025) * (i % 2 === 0 ? 1 : -1),
    size: i % 3 === 0 ? 2.6 : 1.5
  }))

  let time = 0

  const project3D = (
    x: number,
    y: number,
    z: number,
    rotX: number,
    rotY: number,
    rotZ: number,
    cx: number,
    cy: number
  ) => {
    const y1 = y * Math.cos(rotX) - z * Math.sin(rotX)
    const z1 = y * Math.sin(rotX) + z * Math.cos(rotX)
    const x2 = x * Math.cos(rotY) + z1 * Math.sin(rotY)
    const z2 = -x * Math.sin(rotY) + z1 * Math.cos(rotY)
    const x3 = x2 * Math.cos(rotZ) - y1 * Math.sin(rotZ)
    const y3 = x2 * Math.sin(rotZ) + y1 * Math.cos(rotZ)

    const fov = 380
    const scale = fov / (fov + z2)
    return {
      x: cx + x3 * scale,
      y: cy + y3 * scale,
      z: z2,
      scale
    }
  }

  const render = () => {
    time += 0.016
    pointer.x += (pointer.targetX - pointer.x) * 0.08
    pointer.y += (pointer.targetY - pointer.y) * 0.08

    c.clearRect(0, 0, w, h)
    if (w === 0 || h === 0) {
      animFrameId = requestAnimationFrame(render)
      return
    }

    const isDark = document.documentElement.classList.contains('dark')
    const isMobile = w < 640

    // Push orb center toward the right edge on desktop, bleeding slightly past the edge for infinite spatial feel
    const cx = isMobile ? w * 0.82 : w * 0.78
    const cy = h * 0.5
    const baseRadius = isMobile ? Math.min(w, h) * 0.42 : Math.min(w * 0.34, h * 0.58)

    // 1. Ambient background glow surrounding the right-edge orb
    const ambientGlow = c.createRadialGradient(cx, cy, baseRadius * 0.1, cx, cy, baseRadius * 1.65)
    ambientGlow.addColorStop(0, isDark ? 'rgba(56, 189, 248, 0.22)' : 'rgba(14, 165, 233, 0.14)')
    ambientGlow.addColorStop(0.5, isDark ? 'rgba(99, 102, 241, 0.1)' : 'rgba(99, 102, 241, 0.05)')
    ambientGlow.addColorStop(1, 'transparent')
    c.fillStyle = ambientGlow
    c.beginPath()
    c.arc(cx, cy, baseRadius * 1.65, 0, Math.PI * 2)
    c.fill()

    // 2. Periodic radar pulse waves radiating from the center
    const waveProgress = (time * 0.38) % 1
    const waveRadius = baseRadius * (0.25 + waveProgress * 1.25)
    const waveAlpha = (1 - waveProgress) * (isDark ? 0.35 : 0.22)
    c.strokeStyle = isDark ? `rgba(103, 232, 249, ${waveAlpha})` : `rgba(2, 132, 199, ${waveAlpha})`
    c.lineWidth = 1.2
    c.beginPath()
    c.arc(cx, cy, waveRadius, 0, Math.PI * 2)
    c.stroke()

    // 3. Large 3D gyroscope orbital rings hugging the right edge
    const rings = [
      {
        r: baseRadius * 1.12,
        rx: 1.05 + pointer.y * 0.35 + Math.sin(time * 0.6) * 0.15,
        ry: time * 0.42 + pointer.x * 0.5,
        rz: 0.28,
        color: isDark ? 'rgba(103, 232, 249, 0.65)' : 'rgba(2, 132, 199, 0.45)',
        dashed: false
      },
      {
        r: baseRadius * 0.9,
        rx: -0.75 + pointer.y * 0.25,
        ry: -time * 0.58 + pointer.x * 0.4,
        rz: -0.48,
        color: isDark ? 'rgba(167, 139, 250, 0.6)' : 'rgba(99, 102, 241, 0.4)',
        dashed: true
      },
      {
        r: baseRadius * 0.68,
        rx: 0.4 + Math.cos(time * 0.7) * 0.25,
        ry: time * 0.82 - pointer.x * 0.3,
        rz: 0.78,
        color: isDark ? 'rgba(224, 242, 254, 0.8)' : 'rgba(14, 165, 233, 0.55)',
        dashed: false
      }
    ]

    rings.forEach((ring) => {
      c.save()
      c.strokeStyle = ring.color
      c.lineWidth = 1.35
      if (ring.dashed) c.setLineDash([4, 6])

      c.beginPath()
      const segments = 72
      for (let s = 0; s <= segments; s++) {
        const theta = (s / segments) * Math.PI * 2
        const px = Math.cos(theta) * ring.r
        const py = Math.sin(theta) * ring.r
        const pt = project3D(px, py, 0, ring.rx, ring.ry, ring.rz, cx, cy)
        if (s === 0) c.moveTo(pt.x, pt.y)
        else c.lineTo(pt.x, pt.y)
      }
      c.stroke()
      c.restore()
    })

    // 4. Energy nodes orbiting along the rings
    orbitNodes.forEach((node) => {
      node.angle += node.speed * (pointer.hovering ? 1.55 : 1)
      const ring = rings[node.ring]
      if (!ring) return
      const px = Math.cos(node.angle) * ring.r
      const py = Math.sin(node.angle) * ring.r
      const pt = project3D(px, py, 0, ring.rx, ring.ry, ring.rz, cx, cy)

      const alpha = Math.max(0.25, Math.min(1, pt.scale * 0.95))
      const glow = c.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, node.size * 3.8)
      glow.addColorStop(0, isDark ? `rgba(255, 255, 255, ${alpha})` : `rgba(2, 132, 199, ${alpha})`)
      glow.addColorStop(0.5, isDark ? `rgba(103, 232, 249, ${alpha * 0.55})` : `rgba(56, 189, 248, ${alpha * 0.35})`)
      glow.addColorStop(1, 'transparent')

      c.fillStyle = glow
      c.beginPath()
      c.arc(pt.x, pt.y, node.size * 3.8, 0, Math.PI * 2)
      c.fill()
    })

    // 5. Central glowing singularity core
    const pulse = 1 + Math.sin(time * 2.8) * 0.09
    const coreR = baseRadius * 0.25 * pulse
    const coreGrad = c.createRadialGradient(cx, cy, 0, cx, cy, coreR * 2.5)
    coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)')
    coreGrad.addColorStop(0.28, isDark ? 'rgba(103, 232, 249, 0.7)' : 'rgba(56, 189, 248, 0.55)')
    coreGrad.addColorStop(0.68, isDark ? 'rgba(99, 102, 241, 0.24)' : 'rgba(99, 102, 241, 0.12)')
    coreGrad.addColorStop(1, 'transparent')

    c.fillStyle = coreGrad
    c.beginPath()
    c.arc(cx, cy, coreR * 2.5, 0, Math.PI * 2)
    c.fill()

    animFrameId = requestAnimationFrame(render)
  }

  render()
}

onMounted(() => {
  initHologramCore()

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (prefersReduced) return

  ctx = gsap.context(() => {
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })

    tl.from(cardRef.value, {
      y: 18,
      opacity: 0,
      scale: 0.98,
      duration: 0.75
    })
      .from(
        '.wow-stagger',
        {
          y: 14,
          opacity: 0,
          stagger: 0.06,
          duration: 0.6
        },
        '-=0.48'
      )
      .from(
        '.wow-gyro-edge',
        {
          opacity: 0,
          scale: 0.92,
          duration: 1.0
        },
        '-=0.6'
      )

    // Latency counter animation (12ms)
    if (latencyRef.value) {
      const counter = { val: 48 }
      gsap.to(counter, {
        val: 12,
        duration: 1.2,
        ease: 'power3.out',
        onUpdate: () => {
          if (latencyRef.value) {
            latencyRef.value.textContent = `${Math.round(counter.val)}ms`
          }
        }
      })
    }

    // Shimmer sweep across primary CTA button every 4.5s (only when default CTA is mounted, not overridden via slot)
    if (stageRef.value?.querySelector('.wow-cta-shimmer')) gsap.to('.wow-cta-shimmer', {
      xPercent: 260,
      duration: 1.15,
      ease: 'power2.inOut',
      repeat: -1,
      repeatDelay: 3.8
    })
  }, stageRef.value!)
})

onUnmounted(() => {
  ctx?.revert()
  if (animFrameId !== null) cancelAnimationFrame(animFrameId)
  resizeObserver?.disconnect()
})
</script>

<template>
  <section
    ref="stageRef"
    @mousemove="handleMouseMove"
    @mouseleave="handleMouseLeave"
    class="wow-banner-stage group relative"
  >
    <!-- Ambient background aura -->
    <div
      aria-hidden="true"
      class="wow-ambient-aura pointer-events-none absolute -inset-2.5 -z-10 rounded-[26px] opacity-80 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
    />

    <div ref="cardRef" class="will-change-transform">
      <UiGlassCard
        variant="crystal"
        padding="none"
        class="wow-crystal-shell relative overflow-hidden !rounded-[22px]"
      >
        <!-- ================================================================
             1. ARCHITECTURAL BACKDROP & OPTICAL EFFECTS
             ================================================================ -->
        <!-- Subtle technical coordinate grid -->
        <div aria-hidden="true" class="wow-grid-pattern pointer-events-none absolute inset-0 opacity-45" />

        <!-- Top-edge converging prism notch -->
        <div
          ref="prismNotchRef"
          aria-hidden="true"
          class="wow-prism-notch pointer-events-none absolute top-0 left-1/2 h-[2px] w-[66%] -translate-x-1/2"
        />

        <!-- Top-down floodlight glow -->
        <div
          aria-hidden="true"
          class="wow-top-flood pointer-events-none absolute inset-x-0 top-0 h-40"
        />

        <!-- Cursor-tracking spotlight -->
        <div
          aria-hidden="true"
          class="pointer-events-none absolute -inset-px opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style="
            background: radial-gradient(
              520px circle at var(--mx, 40%) var(--my, 35%),
              color-mix(in srgb, var(--accent-primary) 16%, transparent),
              transparent 65%
            );
          "
        />

        <!-- ================================================================
             2. 3D GYROSCOPE RIGHT EDGE-BLEED LAYER
             ================================================================ -->
        <div
          aria-hidden="true"
          class="wow-gyro-edge pointer-events-none absolute inset-y-0 right-0 w-full sm:w-[68%] lg:w-[62%]"
        >
          <canvas ref="gyroCanvasRef" class="h-full w-full" />
        </div>

        <!-- ================================================================
             3. MAIN CONTENT (COMPACT, TIGHT, MINIMAL WHITESPACE)
             ================================================================ -->
        <div
          class="relative z-10 flex flex-col justify-between lg:max-w-[66%]"
          :class="props.compact ? 'p-4 sm:px-5 sm:py-4' : 'p-5 sm:p-6 lg:p-7'"
        >
          <!-- Row 1: Status badges -->
          <div v-if="!props.compact" class="wow-stagger flex flex-wrap items-center gap-2.5">
            <UiStatusBadge :label="props.statusLabel" tone="success" pulse />

            <div
              class="inline-flex items-center gap-1.5 rounded-full border border-(--glass-border) bg-(--glass-bg)/75 px-2.5 py-0.5 font-mono text-[10px] tracking-[0.16em] text-(--ink-secondary) uppercase backdrop-blur-md"
            >
              <span class="h-1.5 w-1.5 rounded-full bg-(--accent-primary) shadow-[0_0_8px_var(--accent-primary)]" />
              <span>{{ props.eyebrow }}</span>
            </div>
          </div>

          <!-- Row 2: Compact title & description -->
          <div class="wow-stagger space-y-1" :class="props.compact ? '' : 'mt-3.5 space-y-1.5'">
            <h1
              class="wow-hero-heading font-display leading-[1.12] font-extrabold tracking-tight"
              :class="props.compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl lg:text-[2.25rem]'"
            >
              {{ props.title }}
              <span v-if="props.titleAccent" class="wow-heading-accent"> {{ props.titleAccent }}</span>
            </h1>

            <p
              class="max-w-lg leading-relaxed text-(--ink-secondary)"
              :class="props.compact ? 'text-[13px] sm:line-clamp-1' : 'text-[13.5px] sm:text-sm'"
            >
              {{ props.description }}
            </p>
          </div>

          <!-- Row 3: CTA buttons + inline Telemetry Strip (`actions` slot allows page-level override) -->
          <div
            class="wow-stagger flex flex-wrap items-center gap-3"
            :class="props.compact ? 'mt-3' : 'mt-4'"
          >
            <slot name="actions">
            <!-- Magnetic primary CTA button + shimmer beam -->
            <div
              ref="magneticBtnRef"
              @mousemove="handleMagneticMove"
              @mouseleave="handleMagneticLeave"
              class="inline-block"
            >
              <UButton
                to="/"
                target="_blank"
                size="md"
                variant="solid"
                color="primary"
                icon="i-lucide-sparkles"
                class="wow-cta-primary group/cta relative overflow-hidden !rounded-xl !px-4.5 !py-2.5 text-sm font-semibold"
              >
                <!-- Periodic shimmer sweep -->
                <span
                  aria-hidden="true"
                  class="wow-cta-shimmer pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/35 to-transparent"
                />
                <span class="relative z-10">View Live Portfolio</span>
                <UIcon
                  name="i-lucide-arrow-up-right"
                  class="relative z-10 ml-1 size-4 transition-transform duration-300 group-hover/cta:translate-x-0.5 group-hover/cta:-translate-y-0.5"
                />
              </UButton>
            </div>

            <!-- Secondary Revisions button -->
            <UButton
              to="/admin/revisions"
              size="md"
              variant="outline"
              color="neutral"
              icon="i-lucide-history"
              class="wow-cta-secondary !rounded-xl border-(--glass-border) bg-(--glass-bg)/65 !px-4 !py-2.5 text-sm backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:border-(--accent-primary)/60"
            >
              <span>Revisions</span>
              <span
                class="ml-1.5 rounded bg-(--accent-primary)/15 px-1.5 py-0.5 font-mono text-[9.5px] font-bold tracking-wider text-(--accent-primary)"
              >
                HISTORY
              </span>
            </UButton>

            <!-- Subtle vertical divider -->
            <div class="hidden h-6 w-[1px] bg-(--glass-border) sm:block" />

            <!-- Compact Telemetry Strip replacing extra right-side box -->
            <div
              class="inline-flex items-center gap-3 rounded-xl border border-(--glass-border)/80 bg-(--glass-bg)/60 px-3 py-1.5 font-mono text-[10.5px] backdrop-blur-md"
            >
              <div class="flex items-center gap-1.5">
                <span class="relative flex h-2 w-2">
                  <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span class="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                <span class="font-semibold text-emerald-400">SYNCED</span>
              </div>
              <span class="text-(--glass-border)">|</span>
              <div class="text-(--ink-secondary)">
                EDGE <span ref="latencyRef" class="font-semibold text-(--ink-primary)">12ms</span>
              </div>
            </div>
            </slot>
          </div>
        </div>

        <!-- Bottom architectural horizon line -->
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-x-0 bottom-0 h-[1px] bg-gradient-to-r from-transparent via-(--accent-primary)/50 to-transparent"
        />
      </UiGlassCard>
    </div>
  </section>
</template>

<style scoped>
/* Fade left edge of 3D canvas into card background to avoid a hard seam */
.wow-gyro-edge {
  -webkit-mask-image: linear-gradient(to right, transparent 0%, rgba(0, 0, 0, 0.55) 28%, #000 58%);
  mask-image: linear-gradient(to right, transparent 0%, rgba(0, 0, 0, 0.55) 28%, #000 58%);
}

/* Subtle architectural grid for technical depth */
.wow-grid-pattern {
  background-image:
    linear-gradient(to right, color-mix(in srgb, var(--ink-primary) 5%, transparent) 1px, transparent 1px),
    linear-gradient(to bottom, color-mix(in srgb, var(--ink-primary) 5%, transparent) 1px, transparent 1px);
  background-size: 28px 28px;
  -webkit-mask-image: radial-gradient(ellipse 85% 90% at 35% 50%, #000 20%, transparent 100%);
  mask-image: radial-gradient(ellipse 85% 90% at 35% 50%, #000 20%, transparent 100%);
}

.wow-hero-heading {
  color: var(--ink-primary);
  text-shadow: 0 2px 24px color-mix(in srgb, var(--accent-primary) 16%, transparent);
}

.wow-heading-accent {
  background: linear-gradient(
    115deg,
    var(--accent-primary) 0%,
    #7dd3fc 45%,
    var(--accent-secondary) 100%
  );
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.wow-prism-notch {
  background: linear-gradient(
    90deg,
    transparent 0%,
    rgba(56, 189, 248, 0.8) 20%,
    #ffffff 50%,
    rgba(167, 139, 250, 0.8) 80%,
    transparent 100%
  );
}

.wow-cta-primary,
:slotted(.wow-cta-primary) {
  box-shadow:
    0 6px 24px -4px color-mix(in srgb, var(--accent-primary) 55%, transparent),
    inset 0 1px 0 0 rgba(255, 255, 255, 0.35);
  transition: box-shadow 0.3s ease;
}

.wow-cta-primary:hover,
:slotted(.wow-cta-primary:hover) {
  box-shadow:
    0 10px 30px -3px color-mix(in srgb, var(--accent-primary) 75%, transparent),
    inset 0 1px 0 0 rgba(255, 255, 255, 0.55);
}

.wow-ambient-aura {
  background: radial-gradient(
    65% 75% at 65% 20%,
    color-mix(in srgb, var(--accent-primary) 22%, transparent),
    color-mix(in srgb, var(--accent-secondary) 12%, transparent) 55%,
    transparent 85%
  );
}
</style>

<style>
html.dark .wow-crystal-shell {
  border-top-color: rgba(186, 230, 253, 0.5) !important;
  box-shadow:
    0 20px 55px -15px rgba(0, 0, 0, 0.82),
    0 -2px 30px -6px rgba(56, 189, 248, 0.28),
    inset 0 1px 1px 0 rgba(255, 255, 255, 0.4);
}

html.dark .wow-prism-notch {
  box-shadow:
    0 0 16px 2px rgba(103, 232, 249, 0.85),
    0 2px 28px 4px rgba(129, 140, 248, 0.45);
}

html.dark .wow-top-flood {
  background: radial-gradient(
    75% 100% at 55% 0%,
    rgba(103, 232, 249, 0.16) 0%,
    rgba(99, 102, 241, 0.06) 50%,
    transparent 100%
  );
}
</style>