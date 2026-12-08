<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

const headerRef = ref<HTMLElement | null>(null)
const containerRef = ref<HTMLElement | null>(null)
const logoRef = ref<HTMLElement | null>(null)
const diamondRef = ref<HTMLElement | null>(null)
const progressRef = ref<HTMLElement | null>(null)

const ORIGINAL_TEXT = 'TARA // ADMIN'
const displayText = ref(ORIGINAL_TEXT)
const currentTime = ref('')

let ctx: gsap.Context
let scrambleInterval: ReturnType<typeof setInterval> | null = null
let clockInterval: ReturnType<typeof setInterval> | null = null

// 1. Hiệu ứng giải mã ký tự (Cyber Scramble)
const triggerScramble = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/\\#%&*'
  let iteration = 0

  if (scrambleInterval) clearInterval(scrambleInterval)

  // Xoay viên kim cương tăng tốc khi hover
  if (diamondRef.value) {
    gsap.to(diamondRef.value, {
      rotation: '+=180',
      scale: 1.25,
      duration: 0.6,
      ease: 'back.out(2)'
    })
  }

  scrambleInterval = setInterval(() => {
    displayText.value = ORIGINAL_TEXT.split('')
      .map((char, index) => {
        if (char === ' ') return ' '
        if (index < iteration) return ORIGINAL_TEXT[index]
        return chars[Math.floor(Math.random() * chars.length)]
      })
      .join('')

    if (iteration >= ORIGINAL_TEXT.length) {
      if (scrambleInterval) clearInterval(scrambleInterval)
      displayText.value = ORIGINAL_TEXT
    }
    iteration += 1 / 2
  }, 28)
}

const resetDiamond = () => {
  if (diamondRef.value) {
    gsap.to(diamondRef.value, {
      scale: 1,
      duration: 0.4,
      ease: 'power2.out'
    })
  }
}

// 2. Hiệu ứng Spotlight Border & Magnetic Logo theo chuột
const handleMouseMove = (e: MouseEvent) => {
  if (!containerRef.value) return
  const rect = containerRef.value.getBoundingClientRect()
  const x = e.clientX - rect.left
  const y = e.clientY - rect.top

  containerRef.value.style.setProperty('--mouse-x', `${x}px`)
  containerRef.value.style.setProperty('--mouse-y', `${y}px`)
}

const handleLogoMagnetic = (e: MouseEvent) => {
  if (!logoRef.value) return
  const rect = logoRef.value.getBoundingClientRect()
  const relX = e.clientX - rect.left - rect.width / 2
  const relY = e.clientY - rect.top - rect.height / 2

  gsap.to(logoRef.value, {
    x: relX * 0.25,
    y: relY * 0.35,
    duration: 0.35,
    ease: 'power2.out'
  })
}

const resetLogoMagnetic = () => {
  if (!logoRef.value) return
  gsap.to(logoRef.value, {
    x: 0,
    y: 0,
    duration: 0.6,
    ease: 'elastic.out(1, 0.4)'
  })
}

// Đồng hồ thời gian thực cho HUD
const updateClock = () => {
  const now = new Date()
  currentTime.value = now.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
}

onMounted(() => {
  updateClock()
  clockInterval = setInterval(updateClock, 1000)

  ctx = gsap.context(() => {
    // A. Entrance Animation (Bung nở từ tâm)
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })

    tl.from(containerRef.value, {
      y: -36,
      opacity: 0,
      scaleX: 0.88,
      duration: 0.9
    })
      .from(
        '.hud-stagger',
        {
          y: -12,
          opacity: 0,
          stagger: 0.08,
          duration: 0.6
        },
        '-=0.55'
      )

    // B. Nhịp thở (Ambient Pulse) cho lõi kim cương
    gsap.to(diamondRef.value, {
      boxShadow: '0 0 14px var(--accent-primary)',
      repeat: -1,
      yoyo: true,
      duration: 1.6,
      ease: 'sine.inOut'
    })

    // C. Thanh tiến trình cuộn trang (Scroll Progress)
    gsap.to(progressRef.value, {
      scaleX: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: document.documentElement,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.2
      }
    })

    // D. Thu gọn thông minh khi cuộn trang (Smart Compact Header)
    ScrollTrigger.create({
      start: 'top -40',
      onEnter: () => {
        gsap.to(headerRef.value, { paddingTop: '0.5rem', duration: 0.35, ease: 'power2.out' })
        gsap.to(containerRef.value, {
          maxWidth: '68rem', // Thu nhẹ chiều rộng tạo cảm giác nổi (floating dock)
          duration: 0.4,
          ease: 'power2.out'
        })
      },
      onLeaveBack: () => {
        gsap.to(headerRef.value, { paddingTop: '0.75rem', duration: 0.35, ease: 'power2.out' })
        gsap.to(containerRef.value, {
          maxWidth: '72rem', // max-w-6xl
          duration: 0.4,
          ease: 'power2.out'
        })
      }
    })
  }, headerRef.value!)
})

onUnmounted(() => {
  ctx?.revert()
  if (scrambleInterval) clearInterval(scrambleInterval)
  if (clockInterval) clearInterval(clockInterval)
})
</script>

<template>
  <header
    ref="headerRef"
    class="fixed inset-x-0 top-0 z-30 px-4 pt-3 transition-colors sm:px-6 lg:px-8"
  >
    <div
      ref="containerRef"
      @mousemove="handleMouseMove"
      class="vip-hud-bar glass-panel-strong group relative mx-auto flex h-14 max-w-6xl items-center justify-between overflow-hidden rounded-2xl px-4 sm:px-6"
    >
      <!-- Lớp ánh sáng Spotlight chạy theo chuột -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -inset-px rounded-2xl opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style="
          background: radial-gradient(
            380px circle at var(--mouse-x, 50%) var(--mouse-y, 50%),
            color-mix(in srgb, var(--accent-primary) 18%, transparent),
            transparent 70%
          );
        "
      />

      <!-- 4 Góc tọa độ HUD siêu mảnh -->
      <span aria-hidden="true" class="hud-corner top-1.5 left-2 border-t border-l" />
      <span aria-hidden="true" class="hud-corner top-1.5 right-2 border-t border-r" />
      <span aria-hidden="true" class="hud-corner bottom-1.5 left-2 border-b border-l" />
      <span aria-hidden="true" class="hud-corner bottom-1.5 right-2 border-b border-r" />

      <!-- Trái: Magnetic Brand Logo + Text Scramble -->
      <div class="hud-stagger relative z-10 flex items-center gap-4">
        <NuxtLink
          ref="logoRef"
          to="/"
          @mouseenter="triggerScramble"
          @mouseleave="() => { resetDiamond(); resetLogoMagnetic(); }"
          @mousemove="handleLogoMagnetic"
          class="inline-flex items-center gap-3 py-1 font-display text-sm font-bold tracking-[0.16em] text-(--ink-primary) select-none"
        >
          <span class="relative flex h-3.5 w-3.5 items-center justify-center">
            <!-- Vòng radar pulse -->
            <span
              aria-hidden="true"
              class="absolute inset-0 animate-ping rounded-[3px] bg-(--accent-primary) opacity-30"
            />
            <!-- Lõi kim cương xoay -->
            <span
              ref="diamondRef"
              aria-hidden="true"
              class="relative h-2.5 w-2.5 rotate-45 rounded-[2px] bg-gradient-to-br from-(--accent-primary) to-(--accent-secondary)"
            />
          </span>

          <span class="min-w-[138px] tabular-nums">
            {{ displayText }}
          </span>
        </NuxtLink>
      </div>

      <!-- Giữa: Live System Telemetry (Ẩn trên mobile nhỏ) -->
      <div
        class="hud-stagger hidden items-center gap-3 rounded-full border border-white/10 bg-black/5 px-3.5 py-1 text-[11px] font-medium tracking-widest text-(--ink-primary)/70 backdrop-blur-md md:flex dark:bg-white/5"
      >
        <span class="flex items-center gap-1.5">
          <span class="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
          <span>SYS.ACTIVE</span>
        </span>
        <span class="opacity-30">|</span>
        <span class="font-mono tabular-nums opacity-85">{{ currentTime || '00:00:00' }}</span>
        <span class="opacity-30">|</span>
        <span class="text-(--accent-primary) font-semibold">ROOT</span>
      </div>

      <!-- Phải: Controls -->
      <div class="hud-stagger relative z-10 flex items-center gap-2.5">
        <UiThemeToggle />

        <UiCrystalButton
          to="/"
          variant="glass"
          size="sm"
          class="group/btn relative overflow-hidden"
        >
          <span class="relative z-10 flex items-center gap-1.5">
            <span>Back to Portfolio</span>
            <span
              aria-hidden="true"
              class="inline-block transition-transform duration-300 group-hover/btn:translate-x-1"
            >
              ↗
            </span>
          </span>
        </UiCrystalButton>
      </div>

      <!-- Thanh Scroll Progress chạy dọc đáy Header -->
      <div
        ref="progressRef"
        aria-hidden="true"
        class="absolute bottom-0 left-0 h-[2px] w-full origin-left scale-x-0 bg-gradient-to-r from-(--accent-primary) via-(--accent-secondary) to-(--accent-primary)"
      />
    </div>
  </header>
</template>

<style scoped>
.vip-hud-bar {
  box-shadow:
    0 10px 30px -10px rgba(0, 0, 0, 0.25),
    inset 0 1px 0 0 rgba(255, 255, 255, 0.15);
}

.hud-corner {
  position: absolute;
  width: 6px;
  height: 6px;
  border-color: color-mix(in srgb, var(--accent-primary) 45%, transparent);
  pointer-events: none;
  transition: border-color 0.3s ease, transform 0.3s ease;
}

.vip-hud-bar:hover .hud-corner {
  border-color: var(--accent-primary);
}
</style>