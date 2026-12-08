export type ConfirmTone = 'danger' | 'warning' | 'primary';

export interface ConfirmOptions {
  title: string;
  description?: string;
  eyebrow?: string;
  tone?: ConfirmTone;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void | Promise<void>;
}

interface ConfirmDialogState {
  open: boolean;
  loading: boolean;
  options: Omit<ConfirmOptions, 'onConfirm'> | null;
}

interface PendingConfirmResolver {
  resolve: (confirmed: boolean) => void;
  reject: (err: unknown) => void;
  onConfirm?: () => void | Promise<void>;
}

// Keep callback & Promise resolvers outside useState so Nuxt never serializes functions.
let pendingConfirm: PendingConfirmResolver | null = null;

/**
 * Programmatic Promise-based confirmation dialog backed by `<UiConfirmModal />`.
 * Supports async `onConfirm` callbacks with automatic loading lock.
 */
export function useConfirm() {
  const state = useState<ConfirmDialogState>('tara-confirm-dialog', () => ({
    open: false,
    loading: false,
    options: null,
  }));

  function resetState() {
    state.value = {
      open: false,
      loading: false,
      options: null,
    };
  }

  function open(options: ConfirmOptions): Promise<boolean> {
    if (pendingConfirm) {
      pendingConfirm.resolve(false);
      pendingConfirm = null;
    }

    const { onConfirm, ...serializableOptions } = options;
    state.value = {
      open: true,
      loading: false,
      options: {
        tone: 'danger',
        confirmLabel: 'Confirm',
        cancelLabel: 'Cancel',
        ...serializableOptions,
      },
    };

    return new Promise<boolean>((resolve, reject) => {
      pendingConfirm = { resolve, reject, onConfirm };
    });
  }

  async function confirmAction(): Promise<void> {
    if (!state.value.open || state.value.loading) {
      return;
    }

    const current = pendingConfirm;
    if (!current) {
      resetState();
      return;
    }

    if (!current.onConfirm) {
      pendingConfirm = null;
      resetState();
      current.resolve(true);
      return;
    }

    state.value = {
      ...state.value,
      loading: true,
    };

    try {
      await current.onConfirm();
      pendingConfirm = null;
      resetState();
      current.resolve(true);
    } catch (err) {
      pendingConfirm = null;
      resetState();
      current.reject(err);
    }
  }

  function cancelAction(): void {
    if (state.value.loading) {
      return;
    }

    const current = pendingConfirm;
    pendingConfirm = null;
    resetState();
    current?.resolve(false);
  }

  return {
    state: readonly(state),
    open,
    confirmAction,
    cancelAction,
  };
}
