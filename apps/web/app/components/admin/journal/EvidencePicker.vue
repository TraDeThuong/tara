<script setup lang="ts">
import type {
  JournalEvidenceInputItem,
  ProjectDto,
  WorkExperienceDto,
} from '@tara/contracts';
import { formatDateRange } from '~/utils/format';

const props = defineProps<{
  projects: ProjectDto[];
  experiences: WorkExperienceDto[];
}>();

const projectEvidences = defineModel<JournalEvidenceInputItem[]>('projectEvidences', {
  required: true,
});
const experienceEvidences = defineModel<JournalEvidenceInputItem[]>('experienceEvidences', {
  required: true,
});

const MAX_EVIDENCES = 12;

const selectedProjectId = ref<string | undefined>(undefined);
const selectedExperienceId = ref<string | undefined>(undefined);

const projectMap = computed(() => new Map(props.projects.map((p) => [p.id, p])));
const experienceMap = computed(() => new Map(props.experiences.map((e) => [e.id, e])));

const availableProjectOptions = computed(() => {
  const attached = new Set(projectEvidences.value.map((item) => item.id));
  return props.projects
    .filter((project) => !attached.has(project.id))
    .map((project) => ({
      label: `${project.title}${project.status === 'DRAFT' ? ' (Draft)' : ''}`,
      value: project.id,
    }));
});

const availableExperienceOptions = computed(() => {
  const attached = new Set(experienceEvidences.value.map((item) => item.id));
  return props.experiences
    .filter((exp) => !attached.has(exp.id))
    .map((exp) => ({
      label: `${exp.role} · ${exp.company} (${formatDateRange(exp.startDate, exp.endDate, exp.isCurrent)})${exp.status === 'DRAFT' ? ' [Draft]' : ''}`,
      value: exp.id,
    }));
});

function attachItem(
  list: JournalEvidenceInputItem[],
  id: string | undefined,
): JournalEvidenceInputItem[] | null {
  if (!id || list.length >= MAX_EVIDENCES || list.some((item) => item.id === id)) {
    return null;
  }
  return [...list, { id, note: '' }];
}

function attachProject() {
  const next = attachItem(projectEvidences.value, selectedProjectId.value);
  if (!next) return;
  projectEvidences.value = next;
  selectedProjectId.value = undefined;
}

function attachExperience() {
  const next = attachItem(experienceEvidences.value, selectedExperienceId.value);
  if (!next) return;
  experienceEvidences.value = next;
  selectedExperienceId.value = undefined;
}

function moveItem(
  list: JournalEvidenceInputItem[],
  index: number,
  delta: -1 | 1,
): JournalEvidenceInputItem[] {
  const target = index + delta;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  const current = copy[index];
  const swapped = copy[target];
  if (!current || !swapped) return list;
  copy[index] = swapped;
  copy[target] = current;
  return copy;
}

function removeItem(
  list: JournalEvidenceInputItem[],
  index: number,
): JournalEvidenceInputItem[] {
  return list.filter((_, idx) => idx !== index);
}

function updateNote(
  list: JournalEvidenceInputItem[],
  index: number,
  note: string,
): JournalEvidenceInputItem[] {
  return list.map((item, idx) => (idx === index ? { ...item, note } : item));
}
</script>

<template>
  <div class="space-y-4 rounded-2xl border border-(--glass-border) bg-(--surface-subtle)/40 p-4">
    <div>
      <p class="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-(--accent-primary)">
        Attached Evidence in Practice (Optional)
      </p>
      <p class="mt-0.5 text-xs text-(--ink-muted)">
        Link real projects and work experiences to back this article or principle with verifiable proof. Only PUBLISHED items appear publicly.
      </p>
    </div>

    <!-- Project Evidences -->
    <div class="space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-semibold text-(--ink-primary)">
          Projects ({{ projectEvidences.length }} / {{ MAX_EVIDENCES }})
        </span>
      </div>

      <div class="flex items-center gap-2">
        <USelect
          v-model="selectedProjectId"
          :items="availableProjectOptions"
          placeholder="Select a project to attach..."
          :disabled="availableProjectOptions.length === 0 || projectEvidences.length >= MAX_EVIDENCES"
          class="flex-1"
        />
        <UButton
          type="button"
          size="sm"
          variant="soft"
          color="primary"
          icon="i-lucide-plus"
          :disabled="!selectedProjectId || projectEvidences.length >= MAX_EVIDENCES"
          @click="attachProject"
        >
          Attach
        </UButton>
      </div>

      <div v-if="projectEvidences.length > 0" class="space-y-2">
        <div
          v-for="(item, idx) in projectEvidences"
          :key="item.id"
          class="space-y-2 rounded-xl border border-(--glass-border) bg-default/70 p-3"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex min-w-0 items-center gap-2">
              <span class="font-mono text-[11px] text-(--ink-muted)">#{{ idx + 1 }}</span>
              <span class="truncate text-sm font-semibold text-highlighted">
                {{ projectMap.get(item.id)?.title ?? 'Unknown project' }}
              </span>
              <AdminStatusBadge
                v-if="projectMap.get(item.id)"
                :status="projectMap.get(item.id)!.status"
              />
              <span
                v-if="projectMap.get(item.id)?.status === 'DRAFT'"
                class="text-[11px] text-amber-500"
              >
                Hidden on public page while Draft
              </span>
            </div>

            <div class="flex items-center gap-1">
              <UButton
                type="button"
                size="xs"
                variant="ghost"
                color="neutral"
                icon="i-lucide-arrow-up"
                :disabled="idx === 0"
                aria-label="Move project evidence up"
                @click="projectEvidences = moveItem(projectEvidences, idx, -1)"
              />
              <UButton
                type="button"
                size="xs"
                variant="ghost"
                color="neutral"
                icon="i-lucide-arrow-down"
                :disabled="idx === projectEvidences.length - 1"
                aria-label="Move project evidence down"
                @click="projectEvidences = moveItem(projectEvidences, idx, 1)"
              />
              <UButton
                type="button"
                size="xs"
                variant="ghost"
                color="error"
                icon="i-lucide-x"
                aria-label="Remove project evidence"
                @click="projectEvidences = removeItem(projectEvidences, idx)"
              />
            </div>
          </div>

          <UInput
            :model-value="item.note ?? ''"
            :maxlength="300"
            size="sm"
            placeholder="Optional 1-line proof note: how this project demonstrates the principle..."
            class="w-full"
            @update:model-value="projectEvidences = updateNote(projectEvidences, idx, String($event ?? ''))"
          />
        </div>
      </div>
    </div>

    <USeparator />

    <!-- Work Experience Evidences -->
    <div class="space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-semibold text-(--ink-primary)">
          Work Experiences ({{ experienceEvidences.length }} / {{ MAX_EVIDENCES }})
        </span>
      </div>

      <div class="flex items-center gap-2">
        <USelect
          v-model="selectedExperienceId"
          :items="availableExperienceOptions"
          placeholder="Select a work experience to attach..."
          :disabled="availableExperienceOptions.length === 0 || experienceEvidences.length >= MAX_EVIDENCES"
          class="flex-1"
        />
        <UButton
          type="button"
          size="sm"
          variant="soft"
          color="primary"
          icon="i-lucide-plus"
          :disabled="!selectedExperienceId || experienceEvidences.length >= MAX_EVIDENCES"
          @click="attachExperience"
        >
          Attach
        </UButton>
      </div>

      <div v-if="experienceEvidences.length > 0" class="space-y-2">
        <div
          v-for="(item, idx) in experienceEvidences"
          :key="item.id"
          class="space-y-2 rounded-xl border border-(--glass-border) bg-default/70 p-3"
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex min-w-0 items-center gap-2">
              <span class="font-mono text-[11px] text-(--ink-muted)">#{{ idx + 1 }}</span>
              <span class="truncate text-sm font-semibold text-highlighted">
                <template v-if="experienceMap.get(item.id)">
                  {{ experienceMap.get(item.id)!.role }} · {{ experienceMap.get(item.id)!.company }}
                </template>
                <template v-else>Unknown experience</template>
              </span>
              <AdminStatusBadge
                v-if="experienceMap.get(item.id)"
                :status="experienceMap.get(item.id)!.status"
              />
              <span
                v-if="experienceMap.get(item.id)?.status === 'DRAFT'"
                class="text-[11px] text-amber-500"
              >
                Hidden on public page while Draft
              </span>
            </div>

            <div class="flex items-center gap-1">
              <UButton
                type="button"
                size="xs"
                variant="ghost"
                color="neutral"
                icon="i-lucide-arrow-up"
                :disabled="idx === 0"
                aria-label="Move experience evidence up"
                @click="experienceEvidences = moveItem(experienceEvidences, idx, -1)"
              />
              <UButton
                type="button"
                size="xs"
                variant="ghost"
                color="neutral"
                icon="i-lucide-arrow-down"
                :disabled="idx === experienceEvidences.length - 1"
                aria-label="Move experience evidence down"
                @click="experienceEvidences = moveItem(experienceEvidences, idx, 1)"
              />
              <UButton
                type="button"
                size="xs"
                variant="ghost"
                color="error"
                icon="i-lucide-x"
                aria-label="Remove experience evidence"
                @click="experienceEvidences = removeItem(experienceEvidences, idx)"
              />
            </div>
          </div>

          <UInput
            :model-value="item.note ?? ''"
            :maxlength="300"
            size="sm"
            placeholder="Optional 1-line proof note: what decision or result in this role proves it..."
            class="w-full"
            @update:model-value="experienceEvidences = updateNote(experienceEvidences, idx, String($event ?? ''))"
          />
        </div>
      </div>
    </div>
  </div>
</template>
