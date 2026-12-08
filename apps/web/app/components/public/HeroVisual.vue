
<script setup lang="ts">
import { ref, onMounted, onUnmounted, nextTick } from 'vue'
import gsap from 'gsap'

defineProps<{
  avatarUrl?: string | null
  fullName: string
  openToWork: boolean
  location?: string | null
}>()

const root = ref<HTMLElement | null>(null)
const portrait = ref<HTMLElement | null>(null)

let ctx: gsap.Context | undefined
let cleanup: (() => void) | undefined
let stopOffscreenPause: (() => void) | undefined

onMounted(async () => {
  await nextTick()
  if (!root.value) return

  const el = root.value

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  ctx = gsap.context(() => {
    const tl = gsap.timeline({
      defaults: { ease: 'power3.out' }
    })

    tl.fromTo('.avatar-orbit',
      { opacity: 0, scale: 0.7, rotation: -30 },
      { opacity: 1, scale: 1, rotation: 0, duration: 1.2, stagger: 0.15 }
    )
    .fromTo('.avatar-portrait',
      {
        opacity: 0,
        scale: 0.65,
        clipPath: 'circle(0% at 50% 50%)'
      },
      {
        opacity: 1,
        scale: 1,
        clipPath: 'circle(50% at 50% 50%)',
        duration: 1.4,
        ease: 'power4.out'
      },
      '-=0.7'
    )
    .fromTo('.avatar-info',
      { opacity: 0, y: 15 },
      { opacity: 1, y: 0, stagger: 0.15, duration: 0.7 },
      '-=0.7'
    )

    gsap.to('.orbit-outer', {
      rotation: 360,
      duration: 50,
      repeat: -1,
      ease: 'none'
    })

    gsap.to('.orbit-middle', {
      rotation: -360,
      duration: 35,
      repeat: -1,
      ease: 'none'
    })

    gsap.to('.orbit-inner', {
      rotation: 360,
      duration: 65,
      repeat: -1,
      ease: 'none'
    })

    gsap.to('.avatar-scan', {
      yPercent: 500,
      duration: 4,
      repeat: -1,
      repeatDelay: 2,
      ease: 'power1.inOut'
    })

    gsap.to('.avatar-glow', {
      scale: 1.15,
      opacity: 0.6,
      duration: 3,
      repeat: -1,
      yoyo: true,
      ease: 'sine.inOut'
    })
  }, el)

  stopOffscreenPause = pauseLoopsWhenOffscreen(el, ctx)

  // One reusable tween per axis (restarts from the current value on each call) instead of
  // spawning a fresh tween on every pointermove event.
  let rotateXTo: ((value: number) => void) | null = null
  let rotateYTo: ((value: number) => void) | null = null
  let leaveTween: gsap.core.Tween | null = null

  const handleMove = (event: PointerEvent) => {
    if (!portrait.value) return

    if (!rotateXTo || !rotateYTo) {
      gsap.set(portrait.value, { transformPerspective: 1000 })
      rotateXTo = gsap.quickTo(portrait.value, 'rotationX', { duration: 0.6, ease: 'power2.out' })
      rotateYTo = gsap.quickTo(portrait.value, 'rotationY', { duration: 0.6, ease: 'power2.out' })
    }
    leaveTween?.kill()
    leaveTween = null

    const rect = el.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width - 0.5
    const y = (event.clientY - rect.top) / rect.height - 0.5

    rotateYTo(x * 9)
    rotateXTo(-y * 9)
  }

  const handleLeave = () => {
    if (!portrait.value) return

    leaveTween = gsap.to(portrait.value, {
      rotateX: 0,
      rotateY: 0,
      duration: 0.8,
      ease: 'power3.out'
    })
  }

  el.addEventListener('pointermove', handleMove)
  el.addEventListener('pointerleave', handleLeave)

  cleanup = () => {
    el.removeEventListener('pointermove', handleMove)
    el.removeEventListener('pointerleave', handleLeave)
  }
})

onUnmounted(() => {
  cleanup?.()
  stopOffscreenPause?.()
  ctx?.revert()
})
</script>

<template>
  <div
    ref="root"
    class="relative mx-auto w-full max-w-[340px]
           sm:max-w-[420px] lg:max-w-[480px]"
  >
    <div class="relative aspect-square">

      <!-- Ambient glow -->
      <div
        class="avatar-glow absolute inset-[18%]
               rounded-full bg-(--accent-glow)
               blur-[65px]"
      />

      <!-- Outer orbit -->
      <div
        class="avatar-orbit orbit-outer absolute inset-[1%]
               rounded-full border border-dashed
               border-(--glass-border-accent)"
      >
        <span
          class="absolute left-1/2 top-0
                 h-2.5 w-2.5 -translate-x-1/2
                 rounded-full bg-(--accent-primary)
                 shadow-[0_0_15px_var(--accent-primary)]"
        />
        <span
          class="absolute bottom-[12%] left-[9%]
                 h-1.5 w-1.5 rounded-full
                 bg-(--accent-primary)"
        />
      </div>

      <!-- Middle orbit -->
      <div
        class="avatar-orbit orbit-middle absolute inset-[7%]
               rounded-full border border-(--glass-border)"
      >
        <span
          class="absolute right-[5%] top-[24%]
                 h-2 w-2 rounded-full
                 border border-(--accent-primary)
                 bg-(--glass-bg)"
        />
      </div>

      <!-- Inner orbit -->
      <div
        class="avatar-orbit orbit-inner absolute inset-[12%]
               rounded-full border border-dashed
               border-(--glass-border-accent)/50"
      />

      <!-- Portrait -->
      <div
        ref="portrait"
        class="avatar-portrait absolute inset-[17%]
               overflow-hidden rounded-full
               border border-(--glass-border-accent)
               bg-(--glass-bg)
               shadow-[0_0_45px_-10px_var(--accent-glow)]"
        style="transform-style: preserve-3d;"
      >
        <img
          v-if="avatarUrl"
          :src="avatarUrl"
          :alt="fullName"
          class="h-full w-full rounded-full object-cover"
        />

        <div v-else class="absolute inset-0">
          <ThreeCrystalOrbScene aspect-class="h-full" />
        </div>

        <!-- Portrait overlay -->
        <div
          class="pointer-events-none absolute inset-0
                 rounded-full
                 bg-gradient-to-t
                 from-(--surface-media)/50
                 via-transparent to-transparent"
        />

        <!-- Scanning light -->
        <div
          class="avatar-scan pointer-events-none absolute
                 -top-1/2 left-0 h-1/3 w-full
                 bg-gradient-to-b from-transparent
                 via-(--accent-primary)/20 to-transparent"
        />

        <!-- Inner circular frame -->
        <div
          class="pointer-events-none absolute inset-2
                 rounded-full border border-(--glass-highlight)"
        />
      </div>

      <!-- Status callout -->
      <div
        class="avatar-info glass-panel absolute
               -left-[2%] top-[17%] z-10
               rounded-xl px-3 py-2"
      >
        <p class="font-mono text-[9px]
                  tracking-[0.2em] text-(--ink-muted)">
          STATUS
        </p>

        <p class="mt-1 flex items-center gap-1.5
                  whitespace-nowrap text-xs
                  font-semibold text-(--ink-primary)">
          <span
            class="h-1.5 w-1.5 rounded-full"
            :class="openToWork
              ? 'animate-pulse bg-(--status-success)'
              : 'bg-(--accent-primary)'"
          />
          {{ openToWork ? 'Open to Work' : 'Working' }}
        </p>
      </div>

      <!-- Location callout -->
      <div
        v-if="location"
        class="avatar-info glass-panel absolute
               -right-[2%] bottom-[17%] z-10
               rounded-xl px-3 py-2"
      >
        <p class="font-mono text-[9px]
                  tracking-[0.2em] text-(--ink-muted)">
          BASED IN
        </p>
        <p class="mt-1 whitespace-nowrap
                  text-xs font-semibold text-(--ink-primary)">
          {{ location }}
        </p>
      </div>

      <!-- Bottom index -->
      <div
        class="avatar-info absolute bottom-[3%] left-1/2
               -translate-x-1/2 whitespace-nowrap
               font-mono text-[9px] tracking-[0.3em]
               text-(--ink-muted)"
      >
        <span class="text-(--accent-primary)">✳</span>
        DIGITAL IDENTITY / 001
      </div>

    </div>
  </div>
</template>

<style scoped>
.avatar-orbit {
  will-change: transform, opacity;
}

.avatar-portrait {
  will-change: transform, clip-path;
}

.avatar-info {
  will-change: transform, opacity;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.avatar-scan {
  will-change: transform;
}

@media (max-width: 640px) {
  .avatar-info {
    transform: scale(0.85);
  }
}

@media (prefers-reduced-motion: reduce) {
  .avatar-orbit,
  .avatar-portrait,
  .avatar-info,
  .avatar-scan,
  .avatar-glow {
    animation: none !important;
    transition: none !important;
  }
}
</style>
