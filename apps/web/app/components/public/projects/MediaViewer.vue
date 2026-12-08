<script setup lang="ts">
import type { ProjectDto } from '@tara/contracts';
import { parseVideoEmbedUrl } from '~/utils/video-embed';

/**
 * Compact media viewer for the Projects detail panel: video demo (click to load the
 * embed), cover thumbnail and gallery images, switchable from a thumbnail strip.
 */
const props = defineProps<{
  project: ProjectDto;
}>();

type MediaItem =
  | { kind: 'video'; key: string; cover: string | null; embedUrl: string; provider: string }
  | { kind: 'image'; key: string; src: string; caption: string | null };

const items = computed<MediaItem[]>(() => {
  const list: MediaItem[] = [];
  const embed = parseVideoEmbedUrl(props.project.videoUrl);
  if (embed) {
    list.push({
      kind: 'video',
      key: 'video',
      cover: props.project.videoThumbnail?.publicUrl ?? props.project.thumbnail?.publicUrl ?? null,
      embedUrl: `${embed.embedUrl}${embed.embedUrl.includes('?') ? '&' : '?'}autoplay=1`,
      provider: embed.provider,
    });
  }
  if (props.project.thumbnail?.publicUrl) {
    list.push({ kind: 'image', key: 'thumbnail', src: props.project.thumbnail.publicUrl, caption: null });
  }
  for (const item of [...props.project.gallery].sort((a, b) => a.sortOrder - b.sortOrder)) {
    list.push({ kind: 'image', key: item.id, src: item.mediaAsset.publicUrl, caption: item.caption });
  }
  return list;
});

const selected = ref(0);
const playing = ref(false);
const current = computed(() => items.value[selected.value] ?? null);

function select(index: number) {
  selected.value = index;
  playing.value = false;
}
</script>

<template>
  <div v-if="current" class="space-y-2.5">
    <div class="relative aspect-video w-full overflow-hidden rounded-xl border border-(--glass-border) bg-(--surface-media)">
      <template v-if="current.kind === 'video'">
        <iframe
          v-if="playing"
          :src="current.embedUrl"
          :title="`${project.title} demo video`"
          class="h-full w-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen
          loading="lazy"
        />
        <button
          v-else
          type="button"
          class="group relative flex h-full w-full cursor-pointer items-center justify-center"
          :aria-label="`Play ${project.title} demo video`"
          @click="playing = true"
        >
          <img
            v-if="current.cover"
            :src="current.cover"
            :alt="`${project.title} video cover`"
            class="absolute inset-0 h-full w-full object-cover opacity-80 transition-transform duration-500 group-hover:scale-105"
          />
          <span
            v-else
            class="absolute inset-0 bg-gradient-to-br from-(--accent-primary)/30 via-(--surface-media) to-(--accent-secondary)/30"
          />
          <span class="relative flex flex-col items-center gap-2">
            <span
              class="flex h-14 w-14 items-center justify-center rounded-full border border-(--accent-primary)/60 bg-(--accent-primary)/20 text-(--ink-on-media) shadow-[0_0_28px_var(--accent-glow)] backdrop-blur-md transition-transform duration-300 group-hover:scale-110"
            >
              <svg class="ml-1 h-6 w-6 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
            <span class="font-mono text-[11px] uppercase tracking-[0.18em] text-(--ink-on-media)/85">
              Video Demo // {{ current.provider }}
            </span>
          </span>
        </button>
      </template>

      <template v-else>
        <img :src="current.src" :alt="current.caption || project.title" class="h-full w-full object-cover" />
        <p
          v-if="current.caption"
          class="absolute inset-x-0 bottom-0 bg-(--surface-media)/70 px-3 py-1.5 text-xs text-(--ink-on-media) backdrop-blur-sm"
        >
          {{ current.caption }}
        </p>
      </template>
    </div>

    <div v-if="items.length > 1" class="flex gap-2 overflow-x-auto pb-1">
      <button
        v-for="(item, index) in items"
        :key="item.key"
        type="button"
        class="relative aspect-video w-20 shrink-0 cursor-pointer overflow-hidden rounded-lg border transition-all"
        :class="index === selected ? 'border-(--accent-primary) ring-2 ring-(--accent-primary)/30' : 'border-(--glass-border) opacity-65 hover:opacity-100'"
        :aria-label="item.kind === 'video' ? 'Show video demo' : `Show image ${index + 1}`"
        :aria-pressed="index === selected"
        @click="select(index)"
      >
        <img
          v-if="item.kind === 'image' || item.cover"
          :src="item.kind === 'image' ? item.src : item.cover!"
          alt=""
          class="h-full w-full object-cover"
        />
        <span v-else class="absolute inset-0 bg-gradient-to-br from-(--accent-primary)/30 to-(--accent-secondary)/30" />
        <span
          v-if="item.kind === 'video'"
          class="absolute inset-0 flex items-center justify-center bg-(--surface-media)/35 text-(--ink-on-media)"
        >
          <svg class="h-4 w-4 fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        </span>
      </button>
    </div>
  </div>
</template>
