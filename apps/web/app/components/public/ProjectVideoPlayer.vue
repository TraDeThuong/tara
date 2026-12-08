<script setup lang="ts">
import type { MediaSummary } from '@tara/contracts';
import { parseVideoEmbedUrl } from '~/utils/video-embed';

const props = defineProps<{
  title: string;
  videoUrl: string | null;
  videoThumbnail: MediaSummary | null;
}>();

const isPlaying = ref(false);

const embedInfo = computed(() => parseVideoEmbedUrl(props.videoUrl));
const iframeSrc = computed(() => {
  if (!embedInfo.value) return '';
  const separator = embedInfo.value.embedUrl.includes('?') ? '&' : '?';
  return `${embedInfo.value.embedUrl}${separator}autoplay=1`;
});
</script>

<template>
  <UiGlassCard v-if="embedInfo" variant="hud" padding="sm">
    <div class="space-y-3">
      <div class="flex items-center justify-between px-1">
        <span class="font-mono text-xs uppercase tracking-wider text-(--accent-primary)">
          Video Demo // {{ embedInfo.provider }}
        </span>
        <span class="font-mono text-[11px] text-(--ink-muted)">
          {{ isPlaying ? 'Embedded Player Active' : 'Click to Play' }}
        </span>
      </div>

      <div class="relative aspect-video w-full overflow-hidden rounded-2xl border border-(--glass-border) bg-(--surface-media)">
        <iframe
          v-if="isPlaying"
          :src="iframeSrc"
          :title="`${title} demo video`"
          class="h-full w-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen
          loading="lazy"
        />

        <button
          v-else
          type="button"
          class="group relative flex h-full w-full cursor-pointer items-center justify-center text-left"
          :aria-label="`Play ${title} demo video`"
          @click="isPlaying = true"
        >
          <img
            v-if="videoThumbnail?.publicUrl"
            :src="videoThumbnail.publicUrl"
            :alt="`${title} video cover`"
            class="h-full w-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-105"
          />
          <div
            v-else
            class="h-full w-full bg-gradient-to-br from-(--accent-primary)/30 via-(--surface-media) to-(--accent-secondary)/30"
          />

          <div
            class="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-(--surface-media)/35 transition-colors group-hover:bg-(--surface-media)/20"
          >
            <span
              class="flex h-16 w-16 items-center justify-center rounded-full border border-(--accent-primary)/60 bg-(--accent-primary)/20 text-(--ink-on-media) shadow-[0_0_28px_var(--accent-glow)] backdrop-blur-md transition-transform duration-300 group-hover:scale-110"
            >
              <svg class="ml-1 h-7 w-7 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
            <span class="font-mono text-xs uppercase tracking-[0.18em] text-(--ink-on-media)/85">
              Launch Demo Video
            </span>
          </div>
        </button>
      </div>
    </div>
  </UiGlassCard>
</template>
