import type { ContentStatus } from '@tara/contracts';

export type ContentStatusFilter = 'ALL' | ContentStatus;

interface ContentFilterOptions<T> {
  /** Text fields matched (case-insensitive, substring) against the search query. */
  searchFields: (item: T) => Array<string | null | undefined>;
  /** Secondary "rail" filter; called only when the rail value is not 'ALL'. */
  matchRail?: (item: T, rail: string) => boolean;
}

/**
 * Client-side status / rail / search filtering for admin CMS lists.
 * Pairs with `AdminFilterBar` (bind `status`, `rail`, `search` via v-model).
 */
export function useContentFilters<T extends { status: ContentStatus }>(
  source: Ref<T[] | null | undefined>,
  options: ContentFilterOptions<T>,
) {
  const status = ref<ContentStatusFilter>('ALL');
  const rail = ref('ALL');
  const search = ref('');

  const counts = computed(() => {
    const list = source.value ?? [];
    const published = list.filter((item) => item.status === 'PUBLISHED').length;
    return { total: list.length, published, draft: list.length - published };
  });

  const hasActiveFilters = computed(
    () => status.value !== 'ALL' || rail.value !== 'ALL' || search.value.trim().length > 0,
  );

  const filtered = computed(() => {
    const q = search.value.trim().toLowerCase();
    return (source.value ?? []).filter((item) => {
      if (status.value !== 'ALL' && item.status !== status.value) return false;
      if (rail.value !== 'ALL' && options.matchRail && !options.matchRail(item, rail.value)) return false;
      if (!q) return true;
      return options.searchFields(item).some((field) => field?.toLowerCase().includes(q));
    });
  });

  function reset() {
    status.value = 'ALL';
    rail.value = 'ALL';
    search.value = '';
  }

  return { status, rail, search, counts, filtered, hasActiveFilters, reset };
}
