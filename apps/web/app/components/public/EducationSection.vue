<script setup lang="ts">
import type { EducationDto } from '@tara/contracts';

const props = defineProps<{
  education: EducationDto[];
}>();

// One credential is on display at a time; the selector appears only with several entries.
const activeIndex = ref(0);
watch(
  () => props.education.length,
  (length) => {
    if (activeIndex.value >= length) activeIndex.value = 0;
  },
);
const activeItem = computed(() => props.education[activeIndex.value] ?? null);
</script>

<template>
  <UiSectionFrame id="education" fullscreen max-width="wide">
    <UiSectionHeader
      eyebrow="04 // Academic"
      title="Education"
      subtitle="Academic foundations and formal engineering studies."
      style-variant="hud-split"
    />

    <div v-if="activeItem" class="w-full" data-reveal>
      <Transition
        mode="out-in"
        enter-active-class="transition duration-300 ease-out"
        enter-from-class="opacity-0 translate-y-3"
        leave-active-class="transition duration-200 ease-in"
        leave-to-class="opacity-0 -translate-y-2"
      >
        <PublicEducationDisplayCase :key="activeItem.id" :item="activeItem" :index="activeIndex" />
      </Transition>

      <!-- Credential selector -->
      <div
        v-if="education.length > 1"
        class="mt-8 flex flex-wrap justify-center gap-2"
        role="group"
        aria-label="Select education entry"
      >
        <button
          v-for="(item, index) in education"
          :key="item.id"
          type="button"
          class="inline-flex max-w-64 items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-[11px] tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent-primary)"
          :class="
            index === activeIndex
              ? 'border-(--glass-border-accent) bg-(--glass-bg-strong) text-(--accent-primary)'
              : 'border-(--glass-border) bg-(--glass-bg) text-(--ink-muted) hover:text-(--ink-primary)'
          "
          :aria-pressed="index === activeIndex"
          @click="activeIndex = index"
        >
          <span class="font-semibold">CRED-{{ String(index + 1).padStart(2, '0') }}</span>
          <span class="truncate">{{ item.institution }}</span>
        </button>
      </div>
    </div>

    <UiGlassCard v-else variant="crystal" padding="lg" data-reveal>
      <UiEmptyState
        title="No education entries published"
        description="Academic history will show here once published."
      />
    </UiGlassCard>
  </UiSectionFrame>
</template>
