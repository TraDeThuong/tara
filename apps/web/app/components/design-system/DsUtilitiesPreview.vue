<script setup lang="ts">
const markdownInput = ref(
  '### Safe Markdown Preview\n\nSupports **bold**, `inline code`, [valid links](https://nuxt.com), and strips unsafe scripts:\n\n<script>alert("xss")<\/script>',
);

const renderedHtml = computed(() => renderSafeMarkdown(markdownInput.value));

const videoUrlInput = ref('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
const parsedVideo = computed(() => parseVideoEmbedUrl(videoUrlInput.value));

const videoPresets = [
  { label: 'YouTube', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
  { label: 'Vimeo', url: 'https://vimeo.com/76979871' },
  { label: 'Untrusted Host', url: 'https://evil.example.com/embed/123' },
];
</script>

<template>
  <div class="space-y-8">
    <UiSectionHeader
      eyebrow="06 // Security Utilities"
      title="Sanitized Markdown & Video Embed Whitelist"
      subtitle="Frontend helpers protecting Profile bioLong, Project write-ups, and optional demo video URLs."
    />

    <div class="grid gap-6 lg:grid-cols-2">
      <UiGlassCard variant="soft" padding="lg">
        <div class="space-y-4">
          <div>
            <h3 class="font-display text-base font-bold text-(--ink-primary)">
              renderSafeMarkdown()
            </h3>
            <p class="text-xs text-(--ink-secondary)">
              Powered by <code class="font-mono">marked</code> + <code class="font-mono">sanitize-html</code>.
            </p>
          </div>

          <textarea
            v-model="markdownInput"
            rows="4"
            aria-label="Markdown test input"
            class="w-full rounded-xl border border-(--glass-border) bg-(--surface-subtle)/70 p-3 font-mono text-xs text-(--ink-primary) focus:border-(--accent-primary) focus:outline-none"
          />

          <div
            class="space-y-2 rounded-xl border border-(--glass-border) bg-(--glass-bg-strong) p-4 text-sm text-(--ink-secondary) [&_a]:text-(--accent-primary) [&_a]:underline [&_code]:rounded [&_code]:bg-(--surface-subtle) [&_code]:px-1 [&_code]:font-mono [&_code]:text-xs [&_h3]:font-display [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-(--ink-primary)"
            v-html="renderedHtml"
          />
        </div>
      </UiGlassCard>

      <UiGlassCard variant="soft" padding="lg">
        <div class="space-y-4">
          <div>
            <h3 class="font-display text-base font-bold text-(--ink-primary)">
              parseVideoEmbedUrl()
            </h3>
            <p class="text-xs text-(--ink-secondary)">
              Strictly whitelists YouTube (<code class="font-mono">youtube-nocookie.com</code>) &amp; Vimeo.
            </p>
          </div>

          <div class="flex flex-wrap gap-2">
            <button
              v-for="preset in videoPresets"
              :key="preset.label"
              type="button"
              class="glass-panel rounded-lg px-3 py-1 font-mono text-[11px] text-(--ink-primary) hover:border-(--glass-border-accent) cursor-pointer"
              @click="videoUrlInput = preset.url"
            >
              {{ preset.label }}
            </button>
          </div>

          <input
            v-model="videoUrlInput"
            type="text"
            aria-label="Video URL test input"
            class="w-full rounded-xl border border-(--glass-border) bg-(--surface-subtle)/70 px-3 py-2 font-mono text-xs text-(--ink-primary) focus:border-(--accent-primary) focus:outline-none"
          >

          <div class="rounded-xl border border-(--glass-border) bg-(--surface-subtle)/60 p-4 font-mono text-xs">
            <div v-if="parsedVideo" class="space-y-1.5">
              <p class="text-(--status-success)">ALLOWED ({{ parsedVideo.provider }})</p>
              <p class="break-all text-(--ink-secondary)">{{ parsedVideo.embedUrl }}</p>
            </div>
            <p v-else class="text-(--status-danger)">
              REJECTED — Only valid YouTube or Vimeo HTTP(S) video URLs are accepted.
            </p>
          </div>
        </div>
      </UiGlassCard>
    </div>
  </div>
</template>
