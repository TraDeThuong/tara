import type { ProjectImportItem } from '@tara/contracts';

/**
 * Hands a single structured-import project (DEC-049) from `/admin/projects`
 * to `/admin/projects/new`, which consumes and clears it.
 */
export function useProjectImportDraft() {
  return useState<Partial<ProjectImportItem> | null>('admin-project-import-draft', () => null);
}
