import type { ProjectContext, ProjectDto } from '@tara/contracts';
import { formatDateRange, formatDuration } from '~/utils/format';

export const PROJECT_CONTEXT_LABELS: Record<ProjectContext, string> = {
  PERSONAL: 'Personal Project',
  ACADEMIC: 'Academic Project',
  WORK: 'Company Project',
  FREELANCE: 'Freelance Project',
};

export const PROJECT_CONTEXT_ICONS: Record<ProjectContext, string> = {
  PERSONAL: 'i-lucide-user',
  ACADEMIC: 'i-lucide-graduation-cap',
  WORK: 'i-lucide-building-2',
  FREELANCE: 'i-lucide-briefcase',
};

/** A project with `teamSize` 1 or unset is a solo project. */
export function isTeamProject(teamSize: number | null | undefined): boolean {
  return typeof teamSize === 'number' && teamSize > 1;
}

export function projectTeamLabel(teamSize: number | null | undefined): string {
  return isTeamProject(teamSize) ? `Team of ${teamSize}` : 'Solo';
}

type ProjectPeriod = Pick<ProjectDto, 'startDate' | 'endDate' | 'isCurrent'>;

/** `Mar 2024 – Jun 2024`, `Jan 2025 – Present`, or '' for legacy rows without a start date. */
export function projectPeriodLabel(project: ProjectPeriod): string {
  if (!project.startDate) return '';
  return formatDateRange(project.startDate, project.endDate, project.isCurrent);
}

/** `4 mos`, `In progress`, or '' when the period is unknown. */
export function projectDurationLabel(project: ProjectPeriod): string {
  if (!project.startDate) return '';
  if (project.isCurrent) return 'In progress';
  if (!project.endDate) return '';
  return formatDuration(project.startDate, project.endDate, false);
}
