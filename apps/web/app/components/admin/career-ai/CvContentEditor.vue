<script setup lang="ts">
import type { CvContent, SkillDto } from '@tara/contracts';
import { experienceToText, projectToText, skillsToText } from '~/utils/cv-editor';

/**
 * Form-based CvContent editor (`DEC-014`). Mutates the bound model in place; list
 * fields keep raw line/comma splits so the caret stays stable while typing, and
 * `normalizeCvContent` cleans them for preview and save.
 */
const props = defineProps<{
  portfolioSkills?: SkillDto[];
}>();

const content = defineModel<CvContent>({ required: true });
const toast = useAppToast();

/** Copies one section as plain text, ready to paste into a design tool such as Canva. */
async function copySection(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success('Copied');
  } catch (err) {
    toast.fromError(err, 'Failed to copy');
  }
}

function linesOf(items: string[]): string {
  return items.join('\n');
}

function splitLines(value: string | number): string[] {
  return String(value).split('\n');
}

function commaOf(items: string[]): string {
  return items.join(', ');
}

function splitComma(value: string | number): string[] {
  return String(value).split(',');
}

function addLink() {
  content.value.header.links.push({ label: '', url: '' });
}

function removeLink(index: number) {
  content.value.header.links.splice(index, 1);
}

function removeSkill(groupIndex: number, itemIndex: number) {
  const group = content.value.skills[groupIndex];
  if (!group) return;
  group.items.splice(itemIndex, 1);
  if (group.items.length === 0) {
    content.value.skills.splice(groupIndex, 1);
  }
}

function moveItem<T>(list: T[], index: number, direction: -1 | 1) {
  const target = index + direction;
  if (target < 0 || target >= list.length) return;
  const [moved] = list.splice(index, 1);
  if (moved !== undefined) list.splice(target, 0, moved);
}

function addLanguage() {
  content.value.languages.push({ name: '', level: null });
}

function removeLanguage(index: number) {
  content.value.languages.splice(index, 1);
}

const selectedSkillIdToAdd = ref<string | undefined>(undefined);

const availablePortfolioSkills = computed(() => {
  const presentIds = new Set(
    content.value.skills.flatMap((group) => group.items.map((item) => item.sourceId)),
  );
  return (props.portfolioSkills ?? []).filter((skill) => !presentIds.has(skill.id));
});

const skillSelectItems = computed(() =>
  availablePortfolioSkills.value.map((skill) => ({
    label: `${skill.name} (${skill.proficiency} · ${skill.category})`,
    value: skill.id,
  })),
);

function addPortfolioSkill() {
  if (!selectedSkillIdToAdd.value) return;
  const skill = availablePortfolioSkills.value.find((s) => s.id === selectedSkillIdToAdd.value);
  if (!skill) return;

  const targetCategory =
    skill.proficiency === 'EXPLORING' ? 'Familiar / Exploring' : skill.category;
  let group = content.value.skills.find((g) => g.category === targetCategory);
  if (!group) {
    group = { category: targetCategory, items: [] };
    content.value.skills.push(group);
  }
  group.items.push({
    sourceId: skill.id,
    name: skill.name,
    proficiency: skill.proficiency,
  });
  selectedSkillIdToAdd.value = undefined;
}

const includedCounts = computed(() => ({
  experiences: content.value.experiences.filter((item) => item.included).length,
  projects: content.value.projects.filter((item) => item.included).length,
  education: content.value.education.filter((item) => item.included).length,
  certifications: content.value.certifications.filter((item) => item.included).length,
}));
</script>

<template>
  <div class="space-y-3">
    <!-- Header -->
    <details open class="cv-editor-section">
      <summary class="cv-editor-summary">Header</summary>
      <div class="cv-editor-body">
        <div class="grid gap-3 sm:grid-cols-2">
          <UFormField label="Full Name" required>
            <UInput v-model="content.header.fullName" class="w-full" />
          </UFormField>
          <UFormField label="Headline" required>
            <UInput v-model="content.header.headline" class="w-full" />
          </UFormField>
          <UFormField label="Email">
            <UInput
              :model-value="content.header.email ?? ''"
              class="w-full"
              @update:model-value="(v) => (content.header.email = String(v))"
            />
          </UFormField>
          <UFormField label="Location">
            <UInput
              :model-value="content.header.location ?? ''"
              class="w-full"
              @update:model-value="(v) => (content.header.location = String(v))"
            />
          </UFormField>
        </div>

        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-xs font-medium text-(--ink-secondary)">Links</span>
            <UButton size="xs" variant="ghost" icon="i-lucide-plus" @click="addLink">Add link</UButton>
          </div>
          <div
            v-for="(link, index) in content.header.links"
            :key="index"
            class="grid grid-cols-[minmax(0,0.4fr)_minmax(0,1fr)_auto] gap-2"
          >
            <UInput v-model="link.label" placeholder="Label" size="sm" />
            <UInput v-model="link.url" placeholder="https://..." size="sm" />
            <UButton
              size="sm"
              color="error"
              variant="ghost"
              icon="i-lucide-x"
              aria-label="Remove link"
              @click="removeLink(index)"
            />
          </div>
        </div>
      </div>
    </details>

    <!-- Summary -->
    <details open class="cv-editor-section">
      <summary class="cv-editor-summary">Professional Summary</summary>
      <div class="cv-editor-body">
        <UTextarea v-model="content.summary" :rows="5" autoresize class="w-full" />
        <div>
          <UButton size="xs" variant="ghost" icon="i-lucide-copy" @click="copySection(content.summary.trim())">
            Copy summary
          </UButton>
        </div>
      </div>
    </details>

    <!-- Skills -->
    <details open class="cv-editor-section">
      <summary class="cv-editor-summary">
        Skills
        <span class="cv-editor-count">{{ content.skills.reduce((n, g) => n + g.items.length, 0) }}</span>
      </summary>
      <div class="cv-editor-body">
        <p class="text-xs text-(--ink-muted)">
          Skills come from your portfolio with their original proficiency. Remove, reorder groups, or re-add portfolio skills below.
        </p>
        <div>
          <UButton size="xs" variant="ghost" icon="i-lucide-copy" @click="copySection(skillsToText(content.skills))">
            Copy skills
          </UButton>
        </div>
        <div
          v-if="skillSelectItems.length > 0"
          class="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-(--glass-border) p-2.5"
        >
          <USelect
            v-model="selectedSkillIdToAdd"
            :items="skillSelectItems"
            placeholder="Select a portfolio skill to add..."
            size="sm"
            class="min-w-52 flex-1"
          />
          <UButton
            size="sm"
            variant="soft"
            icon="i-lucide-plus"
            :disabled="!selectedSkillIdToAdd"
            @click="addPortfolioSkill"
          >
            Add Skill
          </UButton>
        </div>
        <div
          v-for="(group, groupIndex) in content.skills"
          :key="groupIndex"
          class="space-y-2 rounded-lg border border-(--glass-border) p-2.5"
        >
          <div class="flex items-center gap-2">
            <UInput v-model="group.category" size="sm" class="flex-1" />
            <UButton
              size="xs"
              variant="ghost"
              icon="i-lucide-arrow-up"
              aria-label="Move group up"
              :disabled="groupIndex === 0"
              @click="moveItem(content.skills, groupIndex, -1)"
            />
            <UButton
              size="xs"
              variant="ghost"
              icon="i-lucide-arrow-down"
              aria-label="Move group down"
              :disabled="groupIndex === content.skills.length - 1"
              @click="moveItem(content.skills, groupIndex, 1)"
            />
          </div>
          <div class="flex flex-wrap gap-1.5">
            <UBadge
              v-for="(item, itemIndex) in group.items"
              :key="item.sourceId"
              color="neutral"
              variant="soft"
              class="gap-1"
            >
              {{ item.name }}
              <span class="font-mono text-[10px] opacity-60">{{ item.proficiency }}</span>
              <button
                type="button"
                class="ml-0.5 rounded hover:text-(--color-error,#dc2626)"
                :aria-label="`Remove ${item.name}`"
                @click="removeSkill(groupIndex, itemIndex)"
              >
                <UIcon name="i-lucide-x" class="size-3" />
              </button>
            </UBadge>
          </div>
        </div>
      </div>
    </details>

    <!-- Experience -->
    <details open class="cv-editor-section">
      <summary class="cv-editor-summary">
        Experience
        <span class="cv-editor-count">{{ includedCounts.experiences }}/{{ content.experiences.length }}</span>
      </summary>
      <div class="cv-editor-body">
        <div
          v-for="(exp, expIndex) in content.experiences"
          :key="exp.sourceId"
          class="space-y-2.5 rounded-lg border border-(--glass-border) p-3"
          :class="exp.included ? '' : 'opacity-60'"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="truncate text-sm font-semibold text-(--ink-primary)">
              {{ exp.role }} — {{ exp.company }}
            </span>
            <div class="flex items-center gap-1">
              <UButton
                size="xs"
                variant="ghost"
                icon="i-lucide-copy"
                aria-label="Copy experience text"
                @click="copySection(experienceToText(exp))"
              />
              <UButton
                size="xs"
                variant="ghost"
                icon="i-lucide-arrow-up"
                aria-label="Move experience up"
                :disabled="expIndex === 0"
                @click="moveItem(content.experiences, expIndex, -1)"
              />
              <UButton
                size="xs"
                variant="ghost"
                icon="i-lucide-arrow-down"
                aria-label="Move experience down"
                :disabled="expIndex === content.experiences.length - 1"
                @click="moveItem(content.experiences, expIndex, 1)"
              />
              <USwitch v-model="exp.included" label="Include" size="sm" class="ml-1" />
            </div>
          </div>
          <template v-if="exp.included">
            <div class="grid gap-2 sm:grid-cols-2">
              <UInput v-model="exp.role" size="sm" placeholder="Role" />
              <UInput v-model="exp.company" size="sm" placeholder="Company" />
              <UInput v-model="exp.period" size="sm" placeholder="Period" />
              <UInput
                :model-value="exp.location ?? ''"
                size="sm"
                placeholder="Location"
                @update:model-value="(v) => (exp.location = String(v))"
              />
            </div>
            <UFormField label="Tailored bullets" hint="One per line">
              <UTextarea
                :model-value="linesOf(exp.tailoredBullets)"
                :rows="4"
                autoresize
                class="w-full"
                @update:model-value="(v) => (exp.tailoredBullets = splitLines(v))"
              />
            </UFormField>
            <AdminCareerAiCvBulletSources
              :source-id="exp.sourceId"
              :bullets="exp.tailoredBullets"
              :sources="content.tailoringMeta?.bulletSources"
            />
          </template>
        </div>
        <p v-if="content.experiences.length === 0" class="text-xs text-(--ink-muted)">
          No work experience in your portfolio.
        </p>
      </div>
    </details>

    <!-- Projects -->
    <details open class="cv-editor-section">
      <summary class="cv-editor-summary">
        Projects
        <span class="cv-editor-count">{{ includedCounts.projects }}/{{ content.projects.length }}</span>
      </summary>
      <div class="cv-editor-body">
        <div
          v-for="(project, projectIndex) in content.projects"
          :key="project.sourceId"
          class="space-y-2.5 rounded-lg border border-(--glass-border) p-3"
          :class="project.included ? '' : 'opacity-60'"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="truncate text-sm font-semibold text-(--ink-primary)">{{ project.title }}</span>
            <div class="flex items-center gap-1">
              <UButton
                size="xs"
                variant="ghost"
                icon="i-lucide-copy"
                aria-label="Copy project text"
                @click="copySection(projectToText(project))"
              />
              <UButton
                size="xs"
                variant="ghost"
                icon="i-lucide-arrow-up"
                aria-label="Move project up"
                :disabled="projectIndex === 0"
                @click="moveItem(content.projects, projectIndex, -1)"
              />
              <UButton
                size="xs"
                variant="ghost"
                icon="i-lucide-arrow-down"
                aria-label="Move project down"
                :disabled="projectIndex === content.projects.length - 1"
                @click="moveItem(content.projects, projectIndex, 1)"
              />
              <USwitch v-model="project.included" label="Include" size="sm" class="ml-1" />
            </div>
          </div>
          <template v-if="project.included">
            <div class="grid gap-2 sm:grid-cols-2">
              <UInput v-model="project.title" size="sm" placeholder="Title" />
              <UInput
                :model-value="project.role ?? ''"
                size="sm"
                placeholder="Role"
                @update:model-value="(v) => (project.role = String(v))"
              />
              <UInput
                :model-value="commaOf(project.techStack)"
                size="sm"
                placeholder="Tech stack (comma separated)"
                @update:model-value="(v) => (project.techStack = splitComma(v))"
              />
              <UInput
                :model-value="project.url ?? ''"
                size="sm"
                placeholder="https://..."
                @update:model-value="(v) => (project.url = String(v))"
              />
            </div>
            <UFormField label="Tailored bullets" hint="One per line">
              <UTextarea
                :model-value="linesOf(project.tailoredBullets)"
                :rows="3"
                autoresize
                class="w-full"
                @update:model-value="(v) => (project.tailoredBullets = splitLines(v))"
              />
            </UFormField>
            <AdminCareerAiCvBulletSources
              :source-id="project.sourceId"
              :bullets="project.tailoredBullets"
              :sources="content.tailoringMeta?.bulletSources"
            />
          </template>
        </div>
        <p v-if="content.projects.length === 0" class="text-xs text-(--ink-muted)">
          No projects in your portfolio.
        </p>
      </div>
    </details>

    <!-- Education -->
    <details class="cv-editor-section">
      <summary class="cv-editor-summary">
        Education
        <span class="cv-editor-count">{{ includedCounts.education }}/{{ content.education.length }}</span>
      </summary>
      <div class="cv-editor-body">
        <div
          v-for="edu in content.education"
          :key="edu.sourceId"
          class="space-y-2.5 rounded-lg border border-(--glass-border) p-3"
          :class="edu.included ? '' : 'opacity-60'"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="truncate text-sm font-semibold text-(--ink-primary)">{{ edu.institution }}</span>
            <USwitch v-model="edu.included" label="Include" size="sm" />
          </div>
          <template v-if="edu.included">
            <div class="grid gap-2 sm:grid-cols-2">
              <UInput v-model="edu.degree" size="sm" placeholder="Degree" />
              <UInput
                :model-value="edu.fieldOfStudy ?? ''"
                size="sm"
                placeholder="Field of study"
                @update:model-value="(v) => (edu.fieldOfStudy = String(v))"
              />
              <UInput v-model="edu.institution" size="sm" placeholder="Institution" />
              <UInput v-model="edu.period" size="sm" placeholder="Period" />
            </div>
            <UFormField label="Highlights" hint="One per line">
              <UTextarea
                :model-value="linesOf(edu.highlights)"
                :rows="2"
                autoresize
                class="w-full"
                @update:model-value="(v) => (edu.highlights = splitLines(v))"
              />
            </UFormField>
          </template>
        </div>
      </div>
    </details>

    <!-- Certifications -->
    <details class="cv-editor-section">
      <summary class="cv-editor-summary">
        Certifications
        <span class="cv-editor-count">{{ includedCounts.certifications }}/{{ content.certifications.length }}</span>
      </summary>
      <div class="cv-editor-body">
        <div
          v-for="cert in content.certifications"
          :key="cert.sourceId"
          class="space-y-2 rounded-lg border border-(--glass-border) p-3"
          :class="cert.included ? '' : 'opacity-60'"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="truncate text-sm font-semibold text-(--ink-primary)">{{ cert.name }}</span>
            <USwitch v-model="cert.included" label="Include" size="sm" />
          </div>
          <div v-if="cert.included" class="grid gap-2 sm:grid-cols-3">
            <UInput v-model="cert.name" size="sm" placeholder="Name" />
            <UInput v-model="cert.issuer" size="sm" placeholder="Issuer" />
            <UInput v-model="cert.date" size="sm" placeholder="Date" />
          </div>
        </div>
      </div>
    </details>

    <!-- Languages -->
    <details class="cv-editor-section">
      <summary class="cv-editor-summary">
        Languages
        <span class="cv-editor-count">{{ content.languages.length }}</span>
      </summary>
      <div class="cv-editor-body">
        <div
          v-for="(lang, index) in content.languages"
          :key="index"
          class="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2"
        >
          <UInput v-model="lang.name" size="sm" placeholder="Language" />
          <UInput
            :model-value="lang.level ?? ''"
            size="sm"
            placeholder="Level (e.g. IELTS 7.0)"
            @update:model-value="(v) => (lang.level = String(v))"
          />
          <UButton
            size="sm"
            color="error"
            variant="ghost"
            icon="i-lucide-x"
            aria-label="Remove language"
            @click="removeLanguage(index)"
          />
        </div>
        <UButton size="xs" variant="ghost" icon="i-lucide-plus" @click="addLanguage">
          Add language
        </UButton>
      </div>
    </details>
  </div>
</template>

<style scoped>
.cv-editor-section {
  border: 1px solid var(--glass-border);
  border-radius: 0.75rem;
  background: var(--glass-bg, transparent);
}

.cv-editor-summary {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
  padding: 0.7rem 0.9rem;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--ink-primary);
  list-style: none;
}

.cv-editor-summary::-webkit-details-marker {
  display: none;
}

.cv-editor-summary::before {
  content: '▸';
  font-size: 0.75rem;
  color: var(--ink-muted);
  transition: transform 0.15s ease;
}

.cv-editor-section[open] > .cv-editor-summary::before {
  transform: rotate(90deg);
}

.cv-editor-count {
  margin-left: auto;
  font-family: var(--font-mono, ui-monospace, monospace);
  font-size: 0.7rem;
  font-weight: 500;
  color: var(--ink-muted);
}

.cv-editor-body {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0 0.9rem 0.9rem;
}
</style>
