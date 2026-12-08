<script setup lang="ts">
import type { ProfileDto, SkillDto } from '@tara/contracts';
import { renderSafeMarkdown } from '~/utils/markdown';

const props = defineProps<{
  profile: ProfileDto;
  /** Published skills; the featured ones render as the Core Stack (DEC-050). */
  skills?: SkillDto[];
}>();

const heroScopeRef = ref<HTMLElement | null>(null);
const visualWrapperRef = ref<HTMLElement | null>(null);
const glowRef = ref<HTMLElement | null>(null);

let removePointerListeners: (() => void) | null = null;

useGsap(heroScopeRef, ({ gsap, reducedMotion }) => {
  if (reducedMotion) return;

  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });

  // 1. Vẽ thanh meta bar
  tl.from('[data-gsap="meta-text"]', {
    x: -16,
    opacity: 0,
    duration: 0.6,
  })
    .from(
      '[data-gsap="meta-line"]',
      {
        scaleX: 0,
        transformOrigin: 'left center',
        duration: 0.9,
      },
      '<0.1'
    )

    // 2. Name decode intro lives in PublicHeroName (own timeline, delayed to follow the meta bar)

    // 3. Thanh accent dọc + nội dung
    .from(
      '[data-gsap="accent-bar"]',
      {
        scaleY: 0,
        transformOrigin: 'top center',
        duration: 0.7,
      },
      '+=0.25'
    )
    .from(
      '[data-gsap="bio-copy"]',
      {
        x: -16,
        opacity: 0,
        duration: 0.75,
        stagger: 0.1,
      },
      '-=0.55'
    )

    // 4. Các nút CTA bật nảy nhẹ
    .from(
      '[data-gsap="cta-btn"]',
      {
        y: 18,
        scale: 0.94,
        opacity: 0,
        duration: 0.6,
        stagger: 0.08,
        ease: 'back.out(1.7)',
        clearProps: 'transform,opacity',
      },
      '-=0.45'
    )

    // 5. Khối Visual phóng to nhẹ
    .from(
      '[data-gsap="hero-visual"]',
      {
        scale: 0.88,
        opacity: 0,
        y: 24,
        duration: 1.1,
        ease: 'power3.out',
      },
      '-=0.9'
    )

    // 6. Dải Bio Deep Dive bên dưới
    .from(
      '[data-gsap="hero-footer"]',
      {
        y: 24,
        opacity: 0,
        duration: 0.8,
        clearProps: 'transform,opacity',
      },
      '-=0.6'
    );

  // 7. Chuyển động lơ lửng vô tận cho khối Visual
  gsap.to('[data-gsap="hero-visual-float"]', {
    y: -10,
    duration: 3.2,
    repeat: -1,
    yoyo: true,
    ease: 'sine.inOut',
  });

  // 8. Tương tác nghiêng 3D & di chuyển quầng sáng toàn màn hình
  const scopeEl = heroScopeRef.value;
  if (scopeEl && window.matchMedia('(pointer: fine)').matches) {
    const xToGlow = gsap.quickTo(glowRef.value, 'x', { duration: 0.8, ease: 'power3' });
    const yToGlow = gsap.quickTo(glowRef.value, 'y', { duration: 0.8, ease: 'power3' });
    const rotX = gsap.quickTo(visualWrapperRef.value, 'rotationX', { duration: 0.6, ease: 'power2' });
    const rotY = gsap.quickTo(visualWrapperRef.value, 'rotationY', { duration: 0.6, ease: 'power2' });

    const onMouseMove = (e: MouseEvent) => {
      const rect = scopeEl.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      const relY = e.clientY - rect.top;

      xToGlow(relX - rect.width / 2);
      yToGlow(relY - rect.height / 2);

      const normX = (relX / rect.width - 0.5) * 2;
      const normY = (relY / rect.height - 0.5) * 2;
      rotY(normX * 6);
      rotX(-normY * 6);
    };

    const onMouseLeave = () => {
      rotX(0);
      rotY(0);
    };

    scopeEl.addEventListener('mousemove', onMouseMove);
    scopeEl.addEventListener('mouseleave', onMouseLeave);
    removePointerListeners = () => {
      scopeEl.removeEventListener('mousemove', onMouseMove);
      scopeEl.removeEventListener('mouseleave', onMouseLeave);
    };
  }
}, { pauseOffscreen: true });

onUnmounted(() => {
  removePointerListeners?.();
  removePointerListeners = null;
});

const renderedBioLong = computed(() => renderSafeMarkdown(props.profile.bioLong));
</script>

<template>
  <!-- Lớp vỏ phá khung (Full-bleed breakout): Phủ 100% chiều rộng viewport dù cha bên ngoài có giới hạn width -->
  <div
    ref="heroScopeRef"
    class="relative left-1/2 w-screen -translate-x-1/2 overflow-x-clip"
  >
    <!-- Lớp nền lưới kỹ thuật mờ + tan mượt ra 4 cạnh màn hình -->
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 -z-20 opacity-[0.04]"
      style="
        background-image: linear-gradient(to right, currentColor 1px, transparent 1px),
          linear-gradient(to bottom, currentColor 1px, transparent 1px);
        background-size: 64px 64px;
        mask-image: radial-gradient(ellipse 75% 70% at 50% 45%, black 35%, transparent 100%);
        -webkit-mask-image: radial-gradient(ellipse 75% 70% at 50% 45%, black 35%, transparent 100%);
      "
    />

    <!-- Quầng sáng tương tác chuột chạy tự do trên toàn chiều ngang màn hình -->
    <div
      ref="glowRef"
      aria-hidden="true"
      class="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 opacity-20"
    >
      <span class="hero-glow-layer absolute" />
    </div>

    <!-- Nội dung bên trong giữ nguyên UiSectionFrame để width khớp 100% với layout gốc -->
    <UiSectionFrame id="about" fullscreen>
      <!-- Main Hero Grid: Giữ nguyên tỷ lệ 7/5 gọn gàng -->
      <div class="grid items-center gap-10 lg:grid-cols-12 lg:gap-6">
        <!-- Cột trái: Typography & CTA -->
        <div class="space-y-7 lg:col-span-7">
          <div data-gsap="bio-copy" class="lg:hidden">
            <PublicHeroStatusRow
              :open-to-work="profile.openToWork"
              :location="profile.location"
            />
          </div>

          <PublicHeroName :full-name="profile.fullName" :nickname="profile.nickname" :delay="0.35" />

          <div class="flex gap-4">
            <span
              data-gsap="accent-bar"
              aria-hidden="true"
              class="w-[3px] shrink-0 rounded-full bg-gradient-to-b from-(--accent-primary) via-(--accent-secondary) to-transparent"
            />
            <div class="space-y-3">
              <p
                data-gsap="bio-copy"
                class="font-display text-lg font-semibold text-balance text-(--ink-primary) sm:text-xl lg:text-2xl"
              >
                {{ profile.headline }}
              </p>
              <p
                data-gsap="bio-copy"
                class="max-w-xl text-base leading-relaxed text-(--ink-secondary)"
              >
                {{ profile.bioShort }}
              </p>
            </div>
          </div>

          <div v-if="skills?.some((skill) => skill.featured)" data-gsap="bio-copy">
            <PublicCoreStack :skills="skills" variant="hero" />
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <div data-gsap="cta-btn">
              <UiCrystalButton href="#projects" variant="primary" size="lg">
                Explore Projects
              </UiCrystalButton>
            </div>
            <div data-gsap="cta-btn">
              <UiCrystalButton href="#contact" variant="glass" size="lg">
                Get in Touch
              </UiCrystalButton>
            </div>
          </div>
        </div>

        <!-- Cột phải: Visual Orb -->
        <div
          data-gsap="hero-visual"
          class="relative flex items-center justify-center lg:col-span-5"
          style="perspective: 1000px"
        >
          <div
            ref="visualWrapperRef"
            class="w-full will-change-transform"
            style="transform-style: preserve-3d"
          >
            <div data-gsap="hero-visual-float">
              <PublicHeroVisual
                :avatar-url="profile.avatar?.publicUrl"
                :full-name="profile.fullName"
                :open-to-work="profile.openToWork"
                :location="profile.location"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Bottom Bento Strip -->
      <div
        data-gsap="hero-footer"
        class="mt-14 rounded-2xl border border-(--glass-border) bg-(--glass-bg)/70 p-1 backdrop-blur-md lg:mt-16"
      >
        <PublicHeroBioDeepDive
          :html="renderedBioLong"
          :links="profile.socialLinks"
        />
      </div>
    </UiSectionFrame>
  </div>
</template>

<style scoped>
/*
 * Mouse-follow glow: the former 520px gradient disk + blur-[140px], baked into one radial
 * gradient with the same Gaussian falloff (computed numerically) so no blur filter runs
 * while it follows the cursor. The layer extends 3σ past the original disk.
 */
/* hero glow: R=260px blur(140px); layer inset -420px; max interp err 0.059%; peak alpha 0.794 */
.hero-glow-layer {
  inset: -420px;
  background: radial-gradient(
    circle closest-side,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 32.93%, var(--accent-secondary)) 79.35%, transparent) 0.00%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 32.79%, var(--accent-secondary)) 78.96%, transparent) 3.23%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 32.39%, var(--accent-secondary)) 77.79%, transparent) 6.45%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 31.74%, var(--accent-secondary)) 75.85%, transparent) 9.68%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 30.87%, var(--accent-secondary)) 73.19%, transparent) 12.90%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 29.80%, var(--accent-secondary)) 69.85%, transparent) 16.13%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 28.57%, var(--accent-secondary)) 65.89%, transparent) 19.35%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 27.22%, var(--accent-secondary)) 61.41%, transparent) 22.58%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 25.79%, var(--accent-secondary)) 56.50%, transparent) 25.81%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 24.30%, var(--accent-secondary)) 51.29%, transparent) 29.03%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 22.80%, var(--accent-secondary)) 45.90%, transparent) 32.26%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 21.30%, var(--accent-secondary)) 40.47%, transparent) 35.48%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 19.83%, var(--accent-secondary)) 35.13%, transparent) 38.71%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 18.40%, var(--accent-secondary)) 30.00%, transparent) 41.94%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 17.04%, var(--accent-secondary)) 25.19%, transparent) 45.16%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 15.73%, var(--accent-secondary)) 20.79%, transparent) 48.39%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 14.51%, var(--accent-secondary)) 16.85%, transparent) 51.61%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 13.35%, var(--accent-secondary)) 13.41%, transparent) 54.84%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 12.28%, var(--accent-secondary)) 10.47%, transparent) 58.06%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 11.28%, var(--accent-secondary)) 8.02%, transparent) 61.29%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 10.35%, var(--accent-secondary)) 6.02%, transparent) 64.52%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 9.49%, var(--accent-secondary)) 4.43%, transparent) 67.74%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 8.70%, var(--accent-secondary)) 3.20%, transparent) 70.97%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 7.98%, var(--accent-secondary)) 2.26%, transparent) 74.19%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 7.31%, var(--accent-secondary)) 1.56%, transparent) 77.42%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 6.70%, var(--accent-secondary)) 1.06%, transparent) 80.65%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 6.14%, var(--accent-secondary)) 0.70%, transparent) 83.87%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 5.63%, var(--accent-secondary)) 0.45%, transparent) 87.10%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 5.16%, var(--accent-secondary)) 0.29%, transparent) 90.32%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 4.73%, var(--accent-secondary)) 0.18%, transparent) 93.55%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 4.34%, var(--accent-secondary)) 0.11%, transparent) 96.77%,
    color-mix(in srgb, color-mix(in srgb, var(--accent-primary) 3.98%, var(--accent-secondary)) 0.06%, transparent) 100.00%
  );
}
</style>
