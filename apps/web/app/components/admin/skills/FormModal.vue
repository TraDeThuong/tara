<script setup lang="ts">
import gsap from 'gsap';
import {
  ContentStatusValues,
  CreateSkillBodySchema,
  SKILL_FEATURED_MAX,
  SkillProficiencyValues,
  type CreateSkillBody,
  type SkillDto,
  type SkillImportItem,
} from '@tara/contracts';
import { skillImportConfig } from '~/utils/portfolio-import';

const props = defineProps<{
  /** Skill being edited; `null` means create mode. */
  skill: SkillDto | null;
  categories: string[];
  /** Pre-filled values for create mode. */
  defaultCategory: string;
  defaultSortOrder: number;
  saving: boolean;
  error: string | null;
  /** Structured-import values applied on top of the create-mode defaults. */
  draft?: Partial<SkillImportItem> | null;
  /** Featured skills of the owner, excluding the one being edited (DEC-050). */
  featuredOthers?: number;
}>();

const open = defineModel<boolean>('open', { required: true });

const emit = defineEmits<{
  submit: [body: CreateSkillBody];
}>();

const state = reactive<CreateSkillBody>({
  name: '',
  category: '',
  proficiency: 'PROFICIENT',
  status: 'DRAFT',
  sortOrder: 0,
  featured: false,
});

const featureLocked = computed(
  () => !state.featured && (props.featuredOthers ?? 0) >= SKILL_FEATURED_MAX,
);

// Template Refs cho GSAP
const formContainerRef = ref<HTMLElement | null>(null);
const previewCardRef = ref<HTMLElement | null>(null);
const previewGlareRef = ref<HTMLElement | null>(null);
const scanlineRef = ref<HTMLElement | null>(null);
const previewBarRefs = ref<HTMLElement[]>([]);

let rotateXTo: gsap.QuickToFunc | null = null;
let rotateYTo: gsap.QuickToFunc | null = null;
let glareXTo: gsap.QuickToFunc | null = null;
let glareYTo: gsap.QuickToFunc | null = null;
let ctx: gsap.Context | null = null;

// Structured import (DEC-049): paste YAML/JSON to replace the matching fields.
const importOpen = ref(false);
const importCurrent = computed(() => (props.skill ? skillImportConfig.fromSource(state) : null));

function applyImport(item: Partial<SkillImportItem>) {
  Object.assign(state, item);
  importOpen.value = false;
}

// Khởi tạo animation mỗi khi Modal mở
watch(open, async (isOpen) => {
  if (!isOpen) {
    ctx?.revert();
    return;
  }

  const s = props.skill;
  state.name = s?.name ?? '';
  state.category = s?.category ?? props.defaultCategory;
  state.proficiency = s?.proficiency ?? 'PROFICIENT';
  state.status = s?.status ?? 'DRAFT';
  state.sortOrder = s?.sortOrder ?? props.defaultSortOrder;
  state.featured = s?.featured ?? false;
  importOpen.value = false;
  if (!s && props.draft) applyImport(props.draft);

  await nextTick();
  if (!formContainerRef.value) return;

  ctx?.revert();
  ctx = gsap.context(() => {
    // 1. Stagger Boot: Các khối trong form xuất hiện theo nhịp cơ khí
    gsap.from('.console-block', {
      y: 16,
      opacity: 0,
      duration: 0.45,
      stagger: 0.06,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    });

    // 2. Nạp thanh năng lượng trên Live Preview
    if (previewBarRefs.value.length) {
      gsap.from(previewBarRefs.value, {
        scaleX: 0,
        transformOrigin: 'left center',
        duration: 0.5,
        stagger: 0.08,
        delay: 0.15,
        ease: 'back.out(1.8)',
      });
    }

    // 3. Cài đặt 3D Tilt cho khung Live Preview
    if (previewCardRef.value) {
      rotateXTo = gsap.quickTo(previewCardRef.value, 'rotationX', { duration: 0.4, ease: 'power3.out' });
      rotateYTo = gsap.quickTo(previewCardRef.value, 'rotationY', { duration: 0.4, ease: 'power3.out' });
    }
    if (previewGlareRef.value) {
      glareXTo = gsap.quickTo(previewGlareRef.value, 'x', { duration: 0.3, ease: 'power2.out' });
      glareYTo = gsap.quickTo(previewGlareRef.value, 'y', { duration: 0.3, ease: 'power2.out' });
    }
  }, formContainerRef.value);
});

onUnmounted(() => {
  ctx?.revert();
});

const proficiencyItems = SkillProficiencyValues.map((value) => ({
  label: value,
  value,
  meta: proficiencyMeta(value),
}));
const statusItems = ContentStatusValues.map((value) => ({ label: value, value }));
const previewMeta = computed(() => proficiencyMeta(state.proficiency));
const isPublished = computed(() => state.status === 'PUBLISHED');

// Hiệu ứng quét tia laser trên thẻ Preview mỗi khi dữ liệu thay đổi
function triggerScanPulse() {
  if (!scanlineRef.value) return;
  gsap.fromTo(
    scanlineRef.value,
    { xPercent: -100, opacity: 0.9 },
    { xPercent: 220, opacity: 0, duration: 0.65, ease: 'power2.inOut' },
  );
}

watch(
  () => [state.name, state.category, state.status],
  () => triggerScanPulse(),
);

// Hiệu ứng nảy lò xo khi đổi Proficiency
function selectProficiency(val: CreateSkillBody['proficiency']) {
  if (state.proficiency === val) return;
  state.proficiency = val;
  triggerScanPulse();

  if (previewCardRef.value) {
    gsap.fromTo(
      previewCardRef.value,
      { scale: 0.975 },
      { scale: 1, duration: 0.45, ease: 'elastic.out(1.2, 0.45)' },
    );
  }
  if (previewBarRefs.value.length) {
    gsap.fromTo(
      previewBarRefs.value,
      { scaleY: 1.5 },
      { scaleY: 1, duration: 0.4, stagger: 0.05, ease: 'back.out(2)' },
    );
  }
}

// Chọn nhanh Category kèm micro-bounce
function pickCategory(cat: string, event: MouseEvent) {
  state.category = cat;
  const el = event.currentTarget as HTMLElement;
  gsap.fromTo(el, { scale: 0.9 }, { scale: 1, duration: 0.35, ease: 'back.out(2.5)' });
}

// 3D Tilt Handlers cho Live Preview
function handlePreviewMove(event: MouseEvent) {
  if (!previewCardRef.value) return;
  const rect = previewCardRef.value.getBoundingClientRect();
  const relX = event.clientX - rect.left;
  const relY = event.clientY - rect.top;
  const normX = relX / rect.width - 0.5;
  const normY = relY / rect.height - 0.5;

  rotateXTo?.(-normY * 14);
  rotateYTo?.(normX * 14);
  glareXTo?.(relX - rect.width / 2);
  glareYTo?.(relY - rect.height / 2);
}

function handlePreviewEnter() {
  if (previewGlareRef.value) {
    gsap.to(previewGlareRef.value, { opacity: 0.85, duration: 0.25 });
  }
}

function handlePreviewLeave() {
  if (previewCardRef.value) {
    gsap.to(previewCardRef.value, {
      rotationX: 0,
      rotationY: 0,
      duration: 0.6,
      ease: 'elastic.out(1, 0.6)',
    });
  }
  if (previewGlareRef.value) {
    gsap.to(previewGlareRef.value, { opacity: 0, duration: 0.3 });
  }
}

function handleSubmit() {
  emit('submit', {
    name: state.name.trim(),
    category: state.category.trim(),
    proficiency: state.proficiency,
    status: state.status,
    sortOrder: Number(state.sortOrder) || 0,
    featured: state.featured,
  });
}
</script>

<template>
  <UModal
    v-model:open="open"
    :ui="{
      content:
        'border border-(--glass-border) bg-(--glass-bg-strong) backdrop-blur-2xl shadow-(--glass-shadow) sm:max-w-xl',
      header: 'border-b border-(--glass-border) pb-4',
    }"
  >
    <template #header>
      <div class="flex items-start justify-between gap-3">
        <div class="space-y-1">
          <div class="flex items-center gap-2">
            <span
              class="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-(--accent-primary)/30 bg-(--accent-primary)/15 text-(--accent-primary)"
            >
              <UIcon :name="skill ? 'i-lucide-sliders-horizontal' : 'i-lucide-sparkles'" class="h-3.5 w-3.5" />
            </span>
            <h3 class="font-display text-lg font-extrabold tracking-tight text-(--ink-primary)">
              {{ skill ? `Calibrate Skill: ${skill.name}` : 'Inject New Skill' }}
            </h3>
          </div>
          <p class="font-mono text-[11px] text-(--ink-muted)">
            Auto-commits a <span class="text-(--ink-secondary)">PortfolioRevision</span> snapshot &amp; purges edge cache.
          </p>
        </div>
        <AdminImportToggle v-model="importOpen" />
      </div>
    </template>

    <template #body>
      <AdminImportPanel
        v-if="importOpen"
        :config="skillImportConfig"
        :current="importCurrent"
        @apply="applyImport"
        @cancel="importOpen = false"
      />
      <div v-show="!importOpen" ref="formContainerRef">
        <UForm :schema="CreateSkillBodySchema" :state="state" class="space-y-5" @submit="handleSubmit">
          <UAlert
            v-if="error"
            color="error"
            variant="soft"
            icon="i-lucide-alert-circle"
            :description="error"
            class="console-block"
          />

          <!-- LIVE HOLOGRAPHIC PREVIEW (Đồng bộ 100% ngôn ngữ thiết kế với SkillCard) -->
          <div class="console-block [perspective:900px]">
            <div
              ref="previewCardRef"
              class="group relative overflow-hidden rounded-2xl border bg-(--glass-bg) p-4 shadow-(--glass-shadow) transition-colors duration-300 will-change-transform [transform-style:preserve-3d]"
              :class="isPublished ? 'border-(--status-success)/35' : 'border-(--status-warning)/35'"
              @pointerenter="handlePreviewEnter"
              @pointermove="handlePreviewMove"
              @pointerleave="handlePreviewLeave"
            >
              <!-- Cyber Micro-Grid nền -->
              <div
                class="pointer-events-none absolute inset-0 opacity-60"
                style="
                  background-image: linear-gradient(to right, color-mix(in srgb, var(--ink-primary) 5%, transparent) 1px, transparent 1px),
                    linear-gradient(to bottom, color-mix(in srgb, var(--ink-primary) 5%, transparent) 1px, transparent 1px);
                  background-size: 18px 18px;
                "
              />

              <!-- Ánh sáng Glare đuổi theo chuột -->
              <div
                ref="previewGlareRef"
                class="pointer-events-none absolute -inset-20 opacity-0 mix-blend-screen will-change-transform"
                :style="{
                  background: `radial-gradient(240px circle at center, ${previewMeta.glowColor}, transparent 70%)`,
                }"
              />

              <!-- Tia quét Laser khi dữ liệu thay đổi -->
              <div
                ref="scanlineRef"
                class="pointer-events-none absolute inset-y-0 left-0 w-1/2 -translate-x-full bg-gradient-to-r from-transparent via-(--glass-highlight) to-transparent skew-x-12 opacity-0"
              />

              <!-- 4 Góc định vị cơ khí -->
              <span class="pointer-events-none absolute top-2 left-2 h-1.5 w-1.5 border-t border-l border-(--glass-border-accent)" />
              <span class="pointer-events-none absolute top-2 right-2 h-1.5 w-1.5 border-t border-r border-(--glass-border-accent)" />
              <span class="pointer-events-none absolute bottom-2 left-2 h-1.5 w-1.5 border-b border-l border-(--glass-border-accent)" />
              <span class="pointer-events-none absolute right-2 bottom-2 h-1.5 w-1.5 border-r border-b border-(--glass-border-accent)" />

              <!-- Header Telemetry -->
              <div class="relative z-10 mb-3 flex items-center justify-between [transform:translateZ(12px)]">
                <span class="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.18em] text-(--ink-muted) uppercase">
                  <span class="h-1.5 w-1.5 animate-pulse rounded-full bg-(--accent-primary)" />
                  Live Hologram Telemetry
                </span>

                <div class="flex items-center gap-2">
                  <span class="rounded bg-(--surface-subtle) px-1.5 py-0.5 font-mono text-[10px] text-(--ink-muted)">
                    IDX·{{ String(state.sortOrder ?? 0).padStart(2, '0') }}
                  </span>
                  <span
                    class="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider uppercase transition-all"
                    :class="
                      isPublished
                        ? 'border-(--status-success)/40 bg-(--status-success)/15 text-(--status-success)'
                        : 'border-(--status-warning)/40 bg-(--status-warning)/15 text-(--status-warning)'
                    "
                  >
                    <span
                      class="h-1.5 w-1.5 rounded-full"
                      :class="isPublished ? 'animate-ping bg-(--status-success)' : 'bg-(--status-warning)'"
                    />
                    {{ state.status }}
                  </span>
                </div>
              </div>

              <!-- Body Preview -->
              <div class="relative z-10 flex items-end justify-between gap-3 [transform:translateZ(20px)]">
                <div class="min-w-0">
                  <p class="font-display truncate text-lg font-extrabold tracking-tight text-(--ink-primary)">
                    {{ state.name.trim() || 'Untitled_Module' }}
                  </p>
                  <p class="mt-0.5 flex items-center gap-1.5 font-mono text-xs text-(--ink-secondary)">
                    <UIcon name="i-lucide-cpu" class="h-3.5 w-3.5 text-(--accent-primary)" />
                    <span>{{ state.category.trim() || 'Uncategorized' }}</span>
                  </p>
                </div>

                <div class="shrink-0 text-right">
                  <UBadge :color="previewMeta.color" variant="subtle" size="xs" class="font-mono font-bold">
                    {{ state.proficiency }}
                  </UBadge>
                  <p class="mt-1 font-mono text-[9px] tracking-widest text-(--ink-muted) uppercase">
                    {{ previewMeta.label }}
                  </p>
                </div>
              </div>

              <!-- 3 Lõi năng lượng -->
              <div class="relative z-10 mt-3.5 grid grid-cols-3 gap-2 [transform:translateZ(14px)]">
                <div
                  v-for="bar in 3"
                  :key="bar"
                  ref="previewBarRefs"
                  class="h-1.5 overflow-hidden rounded-full bg-(--ink-muted)/15"
                >
                  <div
                    class="h-full w-full rounded-full transition-all duration-300"
                    :class="bar <= previewMeta.level ? previewMeta.barClass : 'bg-transparent'"
                  />
                </div>
              </div>
            </div>
          </div>

          <!-- FIELD 1: Skill Name -->
          <UFormField name="name" label="Skill Identifier" required class="console-block">
            <UInput
              v-model="state.name"
              placeholder="e.g. TypeScript, Distributed Systems, GSAP..."
              icon="i-lucide-terminal"
              size="md"
              class="w-full"
            />
          </UFormField>

          <!-- FIELD 2: Category & Quick-Inject Chips -->
          <UFormField name="category" label="Domain Cluster (Category)" required class="console-block">
            <div class="space-y-2.5">
              <UInput
                v-model="state.category"
                placeholder="e.g. Languages, Backend, AI & ML"
                icon="i-lucide-layers"
                size="md"
                class="w-full"
              />
              <div v-if="categories.length > 0" class="flex flex-wrap items-center gap-1.5">
                <span class="font-mono text-[10px] tracking-wider text-(--ink-muted) uppercase">Quick-bind:</span>
                <button
                  v-for="cat in categories"
                  :key="cat"
                  type="button"
                  class="cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[11px] transition-all duration-200"
                  :class="
                    state.category === cat
                      ? 'border-(--accent-primary) bg-(--accent-primary)/15 text-(--accent-primary)'
                      : 'border-(--glass-border) bg-(--glass-bg) text-(--ink-secondary) hover:border-(--glass-border-accent) hover:bg-(--glass-bg-strong) hover:text-(--ink-primary)'
                  "
                  @click="pickCategory(cat, $event)"
                >
                  + {{ cat }}
                </button>
              </div>
            </div>
          </UFormField>

          <!-- FIELD 3: Tactile Proficiency Selector (Nâng cấp trực quan thay cho Select khô khan) -->
          <UFormField name="proficiency" label="Power Calibration (Proficiency)" required class="console-block">
            <div class="grid grid-cols-3 gap-2.5">
              <button
                v-for="item in proficiencyItems"
                :key="item.value"
                type="button"
                class="group relative flex cursor-pointer flex-col items-start justify-between rounded-xl border p-3 text-left transition-all duration-200"
                :class="
                  state.proficiency === item.value
                    ? 'border-(--glass-border-accent) bg-(--accent-primary)/10 shadow-(--glass-shadow)'
                    : 'border-(--glass-border) bg-(--surface-subtle)/60 opacity-65 hover:border-(--glass-border-accent) hover:opacity-100'
                "
                @click="selectProficiency(item.value)"
              >
                <div class="flex w-full items-center justify-between">
                  <span class="font-mono text-[10px] font-bold tracking-wider text-(--ink-primary) uppercase">
                    {{ item.label }}
                  </span>
                  <span
                    class="h-2 w-2 rounded-full transition-transform duration-300"
                    :class="
                      state.proficiency === item.value
                        ? [item.meta.barClass, 'scale-125']
                        : 'bg-(--ink-muted)/30'
                    "
                  />
                </div>
                <span class="mt-1 font-mono text-[9px] tracking-widest text-(--ink-muted) uppercase">
                  LVL 0{{ item.meta.level }} · {{ item.meta.label }}
                </span>
              </button>
            </div>
          </UFormField>

          <!-- FIELD 4: Deployment Status & Sort Order -->
          <div class="console-block grid gap-4 sm:grid-cols-2">
            <UFormField name="status" label="Deployment State" required>
              <USelect v-model="state.status" :items="statusItems" icon="i-lucide-radio" class="w-full" />
            </UFormField>

            <UFormField name="sortOrder" label="Matrix Sort Index">
              <UInput
                v-model.number="state.sortOrder"
                type="number"
                min="0"
                icon="i-lucide-arrow-up-down"
                class="w-full"
              />
            </UFormField>
          </div>

          <!-- FIELD 5: Core Stack (Signature) -->
          <div
            class="console-block flex items-center justify-between gap-4 rounded-xl border px-4 py-3 transition-colors"
            :class="
              state.featured
                ? 'border-amber-400/50 bg-amber-400/10'
                : 'border-(--glass-border) bg-(--surface-subtle)/50'
            "
          >
            <div class="min-w-0">
              <p class="flex items-center gap-1.5 text-sm font-semibold text-(--ink-primary)">
                <UIcon name="i-lucide-star" class="h-4 w-4" :class="state.featured ? 'fill-current text-amber-500' : 'text-(--ink-muted)'" />
                Core Stack
              </p>
              <p class="font-mono text-[11px] text-(--ink-muted)">
                {{
                  featureLocked
                    ? `Full (${SKILL_FEATURED_MAX}/${SKILL_FEATURED_MAX}). Remove another skill from the Core Stack first.`
                    : `Shown in the Hero and the Skills header (max ${SKILL_FEATURED_MAX}, published only).`
                }}
              </p>
            </div>
            <USwitch v-model="state.featured" :disabled="featureLocked" color="warning" />
          </div>

          <!-- ACTION FOOTER -->
          <div class="console-block flex items-center justify-end gap-2.5 border-t border-(--glass-border) pt-4">
            <UButton type="button" variant="ghost" color="neutral" class="font-mono text-xs" @click="open = false">
              Abort
            </UButton>
            <UButton
              type="submit"
              color="primary"
              :icon="skill ? 'i-lucide-cpu' : 'i-lucide-zap'"
              :loading="saving"
              class="font-mono text-xs font-bold tracking-wide shadow-lg"
            >
              {{ skill ? 'Commit Calibration' : 'Deploy Skill Node' }}
            </UButton>
          </div>
        </UForm>
      </div>
    </template>
  </UModal>
</template>