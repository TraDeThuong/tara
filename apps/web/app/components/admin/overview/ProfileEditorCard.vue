<script setup lang="ts">
import {
  UpdateProfileBodySchema,
  type ProfileDto,
  type UpdateProfileBody,
} from '@tara/contracts';
import { ApiClientError } from '~/types/api';
import { renderSafeMarkdown } from '~/utils/markdown';

const props = defineProps<{
  profile: ProfileDto | null;
  profileMissing: boolean;
  loading?: boolean;
}>();

const emit = defineEmits<{
  saved: [profile: ProfileDto];
}>();

const { user } = useAuth();
const toast = useAppToast();
const portfolio = usePortfolio();

interface SocialLinkRow {
  id: number;
  key: string;
  url: string;
}

let nextSocialRowId = 1;
const socialRows = ref<SocialLinkRow[]>([]);
const bioTab = ref<'write' | 'preview'>('write');
const savingProfile = ref(false);
const saveSuccessPulse = ref(false);
const profileError = ref<string | null>(null);
const initialSnapshot = ref<string>('');
const avatarFieldRef = ref<{
  commitUpload: () => Promise<string | null>;
  resetPending: () => void;
} | null>(null);
const avatarPreviewUrl = ref<string | null>(null);

const profileState = reactive<UpdateProfileBody>({
  fullName: '',
  nickname: null,
  headline: '',
  bioShort: '',
  bioLong: '',
  location: null,
  openToWork: true,
  contactEmail: null,
  socialLinks: {},
  defaultLocale: 'en',
  avatarId: null,
});

// Social presets giúp thêm nhanh chỉ với 1 click
const SOCIAL_PRESETS = [
  { key: 'github', label: 'GitHub', icon: 'i-simple-icons-github', placeholder: 'https://github.com/username' },
  { key: 'linkedin', label: 'LinkedIn', icon: 'i-simple-icons-linkedin', placeholder: 'https://linkedin.com/in/username' },
  { key: 'x', label: 'X / Twitter', icon: 'i-simple-icons-x', placeholder: 'https://x.com/username' },
  { key: 'website', label: 'Website', icon: 'i-lucide-globe', placeholder: 'https://yourdomain.com' },
];

function getSocialIcon(key: string): string {
  const normalized = key.trim().toLowerCase();
  if (normalized.includes('github')) return 'i-simple-icons-github';
  if (normalized.includes('linkedin')) return 'i-simple-icons-linkedin';
  if (normalized === 'x' || normalized.includes('twitter')) return 'i-simple-icons-x';
  if (normalized.includes('youtube')) return 'i-simple-icons-youtube';
  if (normalized.includes('discord')) return 'i-simple-icons-discord';
  if (normalized.includes('facebook')) return 'i-simple-icons-facebook';
  return 'i-lucide-arrow-up-right';
}

function serializeCurrentState(): string {
  return JSON.stringify({
    ...profileState,
    socialRows: socialRows.value.map(({ key, url }) => ({ key: key.trim(), url: url.trim() })),
  });
}

function hydrateProfileForm(profile: ProfileDto | null) {
  if (!profile) {
    profileState.fullName = user.value?.name ?? '';
    profileState.nickname = null;
    profileState.headline = '';
    profileState.bioShort = '';
    profileState.bioLong = '';
    profileState.location = null;
    profileState.openToWork = true;
    profileState.contactEmail = user.value?.email ?? null;
    profileState.socialLinks = {};
    profileState.defaultLocale = 'en';
    profileState.avatarId = null;
    avatarPreviewUrl.value = null;
    avatarFieldRef.value?.resetPending();
    socialRows.value = [];
    initialSnapshot.value = serializeCurrentState();
    return;
  }

  profileState.fullName = profile.fullName;
  profileState.nickname = profile.nickname;
  profileState.headline = profile.headline;
  profileState.bioShort = profile.bioShort;
  profileState.bioLong = profile.bioLong;
  profileState.location = profile.location;
  profileState.openToWork = profile.openToWork;
  profileState.contactEmail = profile.contactEmail;
  profileState.socialLinks = { ...profile.socialLinks };
  profileState.defaultLocale = profile.defaultLocale || 'en';
  profileState.avatarId = profile.avatarId;
  avatarPreviewUrl.value = profile.avatar?.publicUrl ?? null;
  avatarFieldRef.value?.resetPending();

  socialRows.value = Object.entries(profile.socialLinks ?? {}).map(([key, url]) => ({
    id: nextSocialRowId++,
    key,
    url,
  }));

  initialSnapshot.value = serializeCurrentState();
}

watch(
  () => props.profile,
  (profile) => {
    hydrateProfileForm(profile);
  },
  { immediate: true },
);

const isDirty = computed(() => serializeCurrentState() !== initialSnapshot.value);

function syncSocialLinksToState() {
  const next: Record<string, string> = {};
  for (const row of socialRows.value) {
    const k = row.key.trim();
    const u = row.url.trim();
    if (k && u) {
      next[k] = u;
    }
  }
  profileState.socialLinks = next;
}

function addSocialRow(presetKey = '') {
  socialRows.value.push({ id: nextSocialRowId++, key: presetKey, url: '' });
}

function removeSocialRow(id: number) {
  socialRows.value = socialRows.value.filter((row) => row.id !== id);
  syncSocialLinksToState();
}

function resetChanges() {
  hydrateProfileForm(props.profile);
  profileError.value = null;
}

const nicknameModel = computed({
  get: () => profileState.nickname ?? '',
  set: (value: string) => {
    profileState.nickname = value.trim() ? value : null;
  },
});

const locationModel = computed({
  get: () => profileState.location ?? '',
  set: (value: string) => {
    profileState.location = value.trim() ? value : null;
  },
});

const contactEmailModel = computed({
  get: () => profileState.contactEmail ?? '',
  set: (value: string) => {
    profileState.contactEmail = value.trim() ? value.trim() : null;
  },
});

const renderedBioPreview = computed(() => renderSafeMarkdown(profileState.bioLong));

const activePreviewSocials = computed(() =>
  socialRows.value.filter((row) => row.key.trim().length > 0),
);

const nameInitials = computed(() => {
  const name = profileState.fullName.trim();
  if (!name) return 'TR';
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
});

// 3D Tilt & Spotlight tracking cho Live Preview Card
const previewCardRef = ref<HTMLElement | null>(null);
const cardTilt = reactive({ rotateX: 0, rotateY: 0, glowX: 50, glowY: 50, hovering: false });

function handlePreviewMouseMove(e: MouseEvent) {
  const el = previewCardRef.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const percentX = (x / rect.width) * 100;
  const percentY = (y / rect.height) * 100;

  cardTilt.glowX = percentX;
  cardTilt.glowY = percentY;
  cardTilt.rotateY = ((x - rect.width / 2) / (rect.width / 2)) * 5;
  cardTilt.rotateX = -((y - rect.height / 2) / (rect.height / 2)) * 5;
  cardTilt.hovering = true;
}

function handlePreviewMouseLeave() {
  cardTilt.rotateX = 0;
  cardTilt.rotateY = 0;
  cardTilt.hovering = false;
}

const previewCardStyle = computed(() => ({
  transform: `perspective(1000px) rotateX(${cardTilt.rotateX}deg) rotateY(${cardTilt.rotateY}deg)`,
  transition: cardTilt.hovering
    ? 'transform 120ms cubic-bezier(0.22, 1, 0.36, 1)'
    : 'transform 500ms cubic-bezier(0.22, 1, 0.36, 1)',
}));

async function handleSaveProfile() {
  if (savingProfile.value) return;
  profileError.value = null;
  syncSocialLinksToState();

  const invalidSocial = socialRows.value.find(
    (row) => (row.key.trim() && !row.url.trim()) || (!row.key.trim() && row.url.trim()),
  );
  if (invalidSocial) {
    profileError.value = 'Each social link row must include both a platform key and a valid URL.';
    return;
  }

  savingProfile.value = true;
  try {
    const finalAvatarId = avatarFieldRef.value
      ? await avatarFieldRef.value.commitUpload()
      : (profileState.avatarId ?? null);
    profileState.avatarId = finalAvatarId;

    const saved = await portfolio.updateAdminProfile({
      fullName: profileState.fullName.trim(),
      nickname: profileState.nickname?.trim() || null,
      headline: profileState.headline.trim(),
      bioShort: profileState.bioShort.trim(),
      bioLong: profileState.bioLong.trim(),
      location: profileState.location?.trim() || null,
      openToWork: profileState.openToWork,
      contactEmail: profileState.contactEmail?.trim() || null,
      socialLinks: profileState.socialLinks,
      defaultLocale: profileState.defaultLocale?.trim() || 'en',
      avatarId: finalAvatarId,
    });
    hydrateProfileForm(saved);
    emit('saved', saved);

    saveSuccessPulse.value = true;
    setTimeout(() => {
      saveSuccessPulse.value = false;
    }, 1800);

    toast.success('Profile deployed', 'Public portfolio cache has been refreshed.');
  } catch (err) {
    profileError.value =
      err instanceof ApiClientError
        ? err.message
        : err instanceof Error
          ? err.message
          : 'Unable to save profile.';
  } finally {
    savingProfile.value = false;
  }
}
</script>

<template>
  <UiGlassCard
    variant="crystal"
    padding="lg"
    class="relative overflow-hidden transition-all duration-500"
    :class="saveSuccessPulse ? 'ring-2 ring-emerald-400/60 shadow-[0_0_40px_-10px_rgba(16,185,129,0.35)]' : ''"
  >
    <!-- Ambient Decorative Mesh Glow -->
    <div
      class="pointer-events-none absolute -top-28 -right-28 h-72 w-72 rounded-full bg-(--accent-primary)/10 blur-3xl"
    />
    <div
      class="pointer-events-none absolute -bottom-28 -left-28 h-72 w-72 rounded-full bg-cyan-500/10 blur-3xl"
    />

    <div class="relative space-y-6">
      <!-- Studio Top Header -->
      <div
        class="flex flex-wrap items-center justify-between gap-4 border-b border-(--glass-border) pb-5"
      >
        <div class="flex items-center gap-3.5">
          <div
            class="flex h-11 w-11 items-center justify-center rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/80 text-(--accent-primary) shadow-inner"
          >
            <UIcon name="i-lucide-fingerprint" class="h-5 w-5" />
          </div>
          <div>
            <div class="flex items-center gap-2">
              <span class="font-mono text-[11px] uppercase tracking-[0.2em] text-(--accent-primary)">
                Identity Studio
              </span>
              <span class="text-(--glass-border)">•</span>
              <span class="font-mono text-[11px] text-(--ink-muted)">
                {{ (profileState.defaultLocale || 'en').toUpperCase() }}
              </span>
            </div>
            <h2 class="font-display text-xl font-bold tracking-tight text-(--ink-primary)">
              Public Profile Editor
            </h2>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <!-- Unsaved changes indicator -->
          <Transition name="fade-scale">
            <div
              v-if="isDirty"
              class="flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300"
            >
              <span class="relative flex h-2 w-2">
                <span
                  class="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75"
                />
                <span class="relative inline-flex h-2 w-2 rounded-full bg-amber-400" />
              </span>
              Unsaved edits
            </div>
          </Transition>

          <UBadge v-if="profileMissing" color="warning" variant="soft" class="rounded-full px-3 py-1">
            Not Initialized — Save to Publish
          </UBadge>
          <UBadge v-else color="success" variant="soft" class="rounded-full px-3 py-1">
            Live on Portfolio
          </UBadge>
        </div>
      </div>

      <!-- Error Alert with Shake Transition -->
      <Transition name="shake-fade">
        <UAlert
          v-if="profileError"
          color="error"
          variant="soft"
          icon="i-lucide-alert-triangle"
          title="Validation or Sync Error"
          :description="profileError"
        />
      </Transition>

      <!-- Skeleton Loading State -->
      <UiSkeleton v-if="loading" variant="profile-editor" />

      <!-- Main Split Studio Layout -->
      <div v-else class="grid items-start gap-8 xl:grid-cols-12">
        <!-- LEFT COLUMN: Interactive Form Controls (7 cols) -->
        <UForm
          :schema="UpdateProfileBodySchema"
          :state="profileState"
          class="space-y-6 xl:col-span-7"
          @submit="handleSaveProfile"
        >
          <!-- Section 1: Core Identity -->
          <div
            class="space-y-4 rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/30 p-4 sm:p-5"
          >
            <div class="flex items-center justify-between">
              <span class="font-mono text-xs font-semibold uppercase tracking-wider text-(--ink-secondary)">
                01 / Core Identity
              </span>
              <span class="text-[11px] text-(--ink-muted)">Required fields *</span>
            </div>

            <div class="grid gap-4 md:grid-cols-2">
              <UFormField name="fullName" label="Full Name" required>
                <UInput
                  v-model="profileState.fullName"
                  icon="i-lucide-user"
                  placeholder="e.g. Nguyen Thanh Tra"
                  class="w-full"
                />
              </UFormField>

              <UFormField name="nickname" label="Nickname (English)">
                <UInput
                  v-model="nicknameModel"
                  icon="i-lucide-at-sign"
                  placeholder="e.g. Tara"
                  class="w-full"
                />
              </UFormField>
            </div>

            <UFormField name="headline" label="Headline" required>
              <UInput
                v-model="profileState.headline"
                icon="i-lucide-sparkles"
                placeholder="e.g. Full-Stack Engineer & AI Systems Builder"
                class="w-full"
              />
            </UFormField>

            <div class="grid gap-4 md:grid-cols-3">
              <UFormField name="location" label="Location">
                <UInput
                  v-model="locationModel"
                  icon="i-lucide-map-pin"
                  placeholder="Ho Chi Minh City, VN"
                  class="w-full"
                />
              </UFormField>

              <UFormField name="contactEmail" label="Contact Email">
                <UInput
                  v-model="contactEmailModel"
                  type="email"
                  icon="i-lucide-mail"
                  placeholder="hello@example.com"
                  class="w-full"
                />
              </UFormField>

              <UFormField name="defaultLocale" label="Locale">
                <USelect
                  v-model="profileState.defaultLocale"
                  :items="[
                    { label: 'English (EN)', value: 'en' },
                    { label: 'Tiếng Việt (VI)', value: 'vi' },
                  ]"
                  class="w-full"
                />
              </UFormField>
            </div>

            <AdminImageUploadField
              ref="avatarFieldRef"
              v-model="profileState.avatarId"
              :initial-url="props.profile?.avatar?.publicUrl ?? null"
              purpose="AVATAR"
              label="Profile Avatar"
              aspect-class="aspect-square w-28"
              :disabled="savingProfile"
              @update:preview-url="avatarPreviewUrl = $event"
            />

            <!-- Interactive Availability Status Card -->
            <div
              class="group flex cursor-pointer items-center justify-between gap-4 rounded-xl border p-3.5 transition-all duration-300"
              :class="
                profileState.openToWork
                  ? 'border-emerald-500/35 bg-emerald-500/10 shadow-[0_0_25px_-12px_rgba(16,185,129,0.5)]'
                  : 'border-(--glass-border) bg-(--surface-subtle)/40 hover:border-(--ink-muted)/40'
              "
              @click="profileState.openToWork = !profileState.openToWork"
            >
              <div class="flex items-center gap-3">
                <span class="relative flex h-3 w-3 shrink-0">
                  <span
                    v-if="profileState.openToWork"
                    class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"
                  />
                  <span
                    class="relative inline-flex h-3 w-3 rounded-full transition-colors duration-300"
                    :class="profileState.openToWork ? 'bg-emerald-400' : 'bg-zinc-500'"
                  />
                </span>
                <div>
                  <p class="text-sm font-semibold text-(--ink-primary)">
                    {{ profileState.openToWork ? 'Open to Work & Collaborations' : 'Heads-Down Focus Mode' }}
                  </p>
                  <p class="text-xs text-(--ink-muted)">
                    {{
                      profileState.openToWork
                        ? 'Pulsing availability badge is live on your portfolio hero.'
                        : 'Availability badge is hidden from public visitors.'
                    }}
                  </p>
                </div>
              </div>
              <USwitch v-model="profileState.openToWork" @click.stop />
            </div>
          </div>

          <!-- Section 2: Narrative & Markdown Studio -->
          <div
            class="space-y-4 rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/30 p-4 sm:p-5"
          >
            <span class="font-mono text-xs font-semibold uppercase tracking-wider text-(--ink-secondary)">
              02 / Narrative & Bio
            </span>

            <UFormField name="bioShort" label="Short Bio (Hero & SEO Meta)" required>
              <template #hint>
                <span
                  class="font-mono text-[11px]"
                  :class="profileState.bioShort.length > 160 ? 'text-amber-400' : 'text-(--ink-muted)'"
                >
                  {{ profileState.bioShort.length }}/160
                </span>
              </template>
              <UTextarea
                v-model="profileState.bioShort"
                :rows="3"
                placeholder="Concise 1-2 sentence hook for your hero section and search previews..."
                class="w-full"
              />
            </UFormField>

            <UFormField name="bioLong" label="Detailed Engineering Story (Markdown)" required>
              <div class="space-y-2.5">
                <!-- Segmented Pill Switcher -->
                <div
                  class="relative inline-grid grid-cols-2 rounded-xl border border-(--glass-border) bg-(--surface-subtle)/70 p-1"
                >
                  <div
                    class="pointer-events-none absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-lg bg-(--accent-primary) shadow-sm transition-transform duration-300 ease-out"
                    :class="bioTab === 'preview' ? 'translate-x-[calc(100%+4px)]' : 'translate-x-0'"
                  />
                  <button
                    type="button"
                    class="relative z-10 flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold transition-colors"
                    :class="bioTab === 'write' ? 'text-white' : 'text-(--ink-secondary)'"
                    @click="bioTab = 'write'"
                  >
                    <UIcon name="i-lucide-code-2" class="h-3.5 w-3.5" />
                    Write
                  </button>
                  <button
                    type="button"
                    class="relative z-10 flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold transition-colors"
                    :class="bioTab === 'preview' ? 'text-white' : 'text-(--ink-secondary)'"
                    @click="bioTab = 'preview'"
                  >
                    <UIcon name="i-lucide-eye" class="h-3.5 w-3.5" />
                    Preview
                  </button>
                </div>

                <Transition name="fade-slide" mode="out-in">
                  <UTextarea
                    v-if="bioTab === 'write'"
                    key="write"
                    v-model="profileState.bioLong"
                    :rows="7"
                    placeholder="Write your engineering background, focus areas, and career narrative in Markdown..."
                    class="w-full font-mono text-xs leading-relaxed"
                  />
                  <div
                    v-else
                    key="preview"
                    class="min-h-44 rounded-xl border border-(--glass-border) bg-(--surface-subtle)/50 p-4"
                  >
                    <div v-if="renderedBioPreview" class="tara-prose" v-html="renderedBioPreview" />
                    <div
                      v-else
                      class="flex h-36 flex-col items-center justify-center gap-1 text-center text-xs text-(--ink-muted)"
                    >
                      <UIcon name="i-lucide-file-text" class="h-5 w-5 opacity-50" />
                      <span>Nothing to preview yet. Switch to Write to draft your bio.</span>
                    </div>
                  </div>
                </Transition>
              </div>
            </UFormField>
          </div>

          <!-- Section 3: Dynamic Social Links with Presets -->
          <div
            class="space-y-3.5 rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/30 p-4 sm:p-5"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span class="font-mono text-xs font-semibold uppercase tracking-wider text-(--ink-secondary)">
                  03 / Social Graph
                </span>
                <p class="text-xs text-(--ink-muted)">
                  Quick-add platforms or create custom link keys.
                </p>
              </div>

              <div class="flex flex-wrap items-center gap-1.5">
                <button
                  v-for="preset in SOCIAL_PRESETS"
                  :key="preset.key"
                  type="button"
                  class="inline-flex items-center gap-1 rounded-lg border border-(--glass-border) bg-(--surface-subtle)/70 px-2.5 py-1 text-[11px] font-medium text-(--ink-secondary) transition-all hover:-translate-y-0.5 hover:border-(--accent-primary)/50 hover:text-(--ink-primary)"
                  @click="addSocialRow(preset.key)"
                >
                  <UIcon :name="preset.icon" class="h-3 w-3" />
                  + {{ preset.label }}
                </button>
                <UButton
                  type="button"
                  size="xs"
                  variant="soft"
                  icon="i-lucide-plus"
                  @click="addSocialRow('')"
                >
                  Custom
                </UButton>
              </div>
            </div>

            <div
              v-if="socialRows.length === 0"
              class="rounded-xl border border-dashed border-(--glass-border) py-6 text-center text-xs text-(--ink-muted)"
            >
              No social links connected yet. Tap a preset chip above to add one.
            </div>

            <TransitionGroup name="list-row" tag="div" class="space-y-2.5">
              <div
                v-for="row in socialRows"
                :key="row.id"
                class="group grid items-center gap-2 rounded-xl border border-(--glass-border)/70 bg-(--surface-subtle)/50 p-2 transition-colors hover:border-(--accent-primary)/40 sm:grid-cols-12"
              >
                <div class="flex items-center gap-2 sm:col-span-4">
                  <div
                    class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-(--surface-subtle) text-(--ink-secondary)"
                  >
                    <UIcon :name="getSocialIcon(row.key)" class="h-4 w-4" />
                  </div>
                  <UInput
                    v-model="row.key"
                    placeholder="github"
                    class="w-full"
                    @update:model-value="syncSocialLinksToState"
                  />
                </div>
                <UInput
                  v-model="row.url"
                  placeholder="https://github.com/username"
                  class="sm:col-span-7"
                  @update:model-value="syncSocialLinksToState"
                />
                <div class="flex justify-end sm:col-span-1">
                  <UButton
                    type="button"
                    color="error"
                    variant="ghost"
                    icon="i-lucide-trash-2"
                    aria-label="Remove social link"
                    @click="removeSocialRow(row.id)"
                  />
                </div>
              </div>
            </TransitionGroup>
          </div>

          <!-- Footer Action Bar -->
          <div
            class="flex flex-wrap items-center justify-between gap-3 border-t border-(--glass-border) pt-4"
          >
            <div class="flex items-center gap-2 text-xs text-(--ink-muted)">
              <UIcon name="i-lucide-image-plus" class="h-4 w-4 text-(--accent-primary)" />
              <span>Avatar R2 upload picker scheduled for Step 3.5</span>
            </div>

            <div class="flex items-center gap-2.5">
              <UButton
                v-if="isDirty"
                type="button"
                variant="ghost"
                color="neutral"
                icon="i-lucide-rotate-ccw"
                @click="resetChanges"
              >
                Discard
              </UButton>

              <UButton
                type="submit"
                color="primary"
                size="lg"
                :loading="savingProfile"
                icon="i-lucide-sparkles"
                class="shadow-lg shadow-(--accent-primary)/20 transition-transform active:scale-95"
              >
                {{ savingProfile ? 'Publishing...' : 'Publish Profile' }}
              </UButton>
            </div>
          </div>
        </UForm>

        <!-- RIGHT COLUMN: Interactive Live Holographic Hero Preview (5 cols) -->
        <div class="space-y-3 xl:sticky xl:top-6 xl:col-span-5">
          <div class="flex items-center justify-between px-1">
            <span class="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-(--ink-secondary)">
              <span class="h-1.5 w-1.5 rounded-full bg-(--accent-primary)" />
              Live Hero Card Preview
            </span>
            <span class="text-[11px] text-(--ink-muted)">Hover to tilt</span>
          </div>

          <!-- 3D Tilt Interactive Card -->
          <div
            ref="previewCardRef"
            :style="previewCardStyle"
            class="relative overflow-hidden rounded-3xl border border-(--glass-border) bg-gradient-to-br from-(--surface-subtle)/90 via-(--surface-subtle)/60 to-(--surface-subtle)/95 p-6 shadow-2xl backdrop-blur-xl"
            @mousemove="handlePreviewMouseMove"
            @mouseleave="handlePreviewMouseLeave"
          >
            <!-- Cursor Spotlight Overlay -->
            <div
              class="pointer-events-none absolute inset-0 transition-opacity duration-300"
              :style="{
                opacity: cardTilt.hovering ? 1 : 0,
                background: `radial-gradient(380px circle at ${cardTilt.glowX}% ${cardTilt.glowY}%, rgba(56, 189, 248, 0.14), transparent 70%)`,
              }"
            />

            <!-- Subtle Grid Texture -->
            <div
              class="pointer-events-none absolute inset-0 opacity-[0.04]"
              style="background-image: radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0); background-size: 20px 20px;"
            />

            <div class="relative space-y-5">
              <!-- Top Row: Avatar + Live Status Pill -->
              <div class="flex items-start justify-between gap-3">
                <div
                  class="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-tr from-(--accent-primary) to-cyan-400 font-display text-xl font-bold text-white shadow-lg"
                >
                  <img
                    v-if="avatarPreviewUrl"
                    :src="avatarPreviewUrl"
                    alt="Profile avatar preview"
                    class="h-full w-full object-cover"
                  />
                  <span v-else>{{ nameInitials }}</span>
                  <span
                    class="absolute -right-1 -bottom-1 flex h-4 w-4 items-center justify-center rounded-full border-2 border-zinc-900 bg-(--accent-primary)"
                  >
                    <UIcon name="i-lucide-check" class="h-2.5 w-2.5 text-white" />
                  </span>
                </div>

                <Transition name="fade-scale">
                  <div
                    v-if="profileState.openToWork"
                    class="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300"
                  >
                    <span class="relative flex h-2 w-2">
                      <span
                        class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"
                      />
                      <span class="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                    </span>
                    Open to Work
                  </div>
                </Transition>
              </div>

              <!-- Name & Headline -->
              <div class="space-y-1.5">
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="font-display text-2xl font-bold tracking-tight text-(--ink-primary)">
                    {{ profileState.fullName.trim() || 'Your Full Name' }}
                  </h3>
                  <span
                    v-if="nicknameModel"
                    class="inline-flex items-center rounded-md border border-(--accent-primary)/30 bg-(--accent-primary)/10 px-2 py-0.5 font-mono text-xs font-medium text-(--accent-primary)"
                  >
                    {{ nicknameModel }}
                  </span>
                </div>
                <p class="text-sm font-medium text-(--accent-primary)">
                  {{ profileState.headline.trim() || 'Your Engineering Headline' }}
                </p>
              </div>

              <!-- Short Bio -->
              <p class="text-sm leading-relaxed text-(--ink-secondary)">
                {{
                  profileState.bioShort.trim() ||
                  'Your concise hero bio will appear right here as you type in the editor...'
                }}
              </p>

              <!-- Metadata Pills (Location & Email) -->
              <div class="flex flex-wrap gap-2 pt-1">
                <span
                  v-if="locationModel"
                  class="inline-flex items-center gap-1.5 rounded-lg border border-(--glass-border) bg-(--surface-subtle)/80 px-2.5 py-1 text-xs text-(--ink-secondary)"
                >
                  <UIcon name="i-lucide-map-pin" class="h-3.5 w-3.5 text-(--accent-primary)" />
                  {{ locationModel }}
                </span>

                <span
                  v-if="contactEmailModel"
                  class="inline-flex items-center gap-1.5 rounded-lg border border-(--glass-border) bg-(--surface-subtle)/80 px-2.5 py-1 text-xs text-(--ink-secondary)"
                >
                  <UIcon name="i-lucide-mail" class="h-3.5 w-3.5 text-(--accent-primary)" />
                  {{ contactEmailModel }}
                </span>
              </div>

              <!-- Social Dock -->
              <div
                v-if="activePreviewSocials.length > 0"
                class="flex flex-wrap items-center gap-2 border-t border-(--glass-border) pt-4"
              >
                <span
                  v-for="social in activePreviewSocials"
                  :key="social.id"
                  class="inline-flex items-center gap-1.5 rounded-xl border border-(--glass-border) bg-(--surface-subtle)/90 px-3 py-1.5 text-xs font-medium text-(--ink-primary) transition-transform hover:-translate-y-0.5"
                >
                  <UIcon :name="getSocialIcon(social.key)" class="h-3.5 w-3.5 text-(--accent-primary)" />
                  <span class="capitalize">{{ social.key }}</span>
                </span>
              </div>
            </div>
          </div>

          <!-- Keyboard / Cache Hint Box -->
          <div
            class="flex items-center justify-between rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/30 px-4 py-3 text-xs text-(--ink-muted)"
          >
            <span>Edge Cache Auto-Invalidation</span>
            <span class="font-mono text-[11px] text-emerald-400">READY</span>
          </div>
        </div>
      </div>
    </div>
  </UiGlassCard>
</template>

<style scoped>
/* List Row Add/Remove Animation */
.list-row-enter-active,
.list-row-leave-active {
  transition: all 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}
.list-row-enter-from {
  opacity: 0;
  transform: translateY(-10px) scale(0.97);
}
.list-row-leave-to {
  opacity: 0;
  transform: translateX(16px) scale(0.96);
}
.list-row-move {
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}

/* Tab Switch Transition */
.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: all 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.fade-slide-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
.fade-slide-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

/* Badge / Status Pill Transition */
.fade-scale-enter-active,
.fade-scale-leave-active {
  transition: all 0.25s cubic-bezier(0.22, 1, 0.36, 1);
}
.fade-scale-enter-from,
.fade-scale-leave-to {
  opacity: 0;
  transform: scale(0.9);
}

/* Error Shake Transition */
.shake-fade-enter-active {
  animation: gentle-shake 0.38s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
}
.shake-fade-leave-active {
  transition: opacity 0.2s ease;
}
.shake-fade-leave-to {
  opacity: 0;
}

@keyframes gentle-shake {
  10%, 90% { transform: translateX(-2px); }
  20%, 80% { transform: translateX(4px); }
  30%, 50%, 70% { transform: translateX(-6px); }
  40%, 60% { transform: translateX(6px); }
}
</style>