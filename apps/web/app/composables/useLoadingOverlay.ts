export interface LoadingOverlayOptions {
  label?: string;
  description?: string;
  eyebrow?: string;
}

interface LoadingOverlayState {
  activeCount: number;
  eyebrow: string;
  label: string;
  description: string;
}

const DEFAULT_EYEBROW = 'Processing';
const DEFAULT_LABEL = 'Synchronizing request...';

/**
 * Global blocking loading overlay composable with nested counter safety.
 */
export function useLoadingOverlay() {
  const state = useState<LoadingOverlayState>('tara-loading-overlay', () => ({
    activeCount: 0,
    eyebrow: DEFAULT_EYEBROW,
    label: DEFAULT_LABEL,
    description: '',
  }));

  const visible = computed(() => state.value.activeCount > 0);

  function show(options?: string | LoadingOverlayOptions) {
    const normalized: LoadingOverlayOptions =
      typeof options === 'string' ? { label: options } : (options ?? {});

    state.value = {
      activeCount: state.value.activeCount + 1,
      eyebrow: normalized.eyebrow ?? DEFAULT_EYEBROW,
      label: normalized.label ?? DEFAULT_LABEL,
      description: normalized.description ?? '',
    };
  }

  function hide() {
    const nextCount = Math.max(0, state.value.activeCount - 1);
    state.value = {
      ...state.value,
      activeCount: nextCount,
      ...(nextCount === 0
        ? {
            eyebrow: DEFAULT_EYEBROW,
            label: DEFAULT_LABEL,
            description: '',
          }
        : {}),
    };
  }

  async function withLoading<T>(
    fn: () => Promise<T>,
    options?: string | LoadingOverlayOptions,
  ): Promise<T> {
    show(options);
    try {
      return await fn();
    } finally {
      hide();
    }
  }

  return {
    state: readonly(state),
    visible,
    show,
    hide,
    withLoading,
  };
}
