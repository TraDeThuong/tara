import { ApiClientError } from '~/types/api';

export type AppToastTone = 'success' | 'error' | 'warning' | 'info';

export interface AppToastOptions {
  title: string;
  description?: string;
  tone?: AppToastTone;
  /** Duration in milliseconds before auto-dismiss. Set `0` to persist until dismissed. */
  duration?: number;
}

export interface AppToastItem {
  id: string;
  title: string;
  description?: string;
  tone: AppToastTone;
  duration: number;
  createdAt: number;
}

interface ToastTimerEntry {
  timer: ReturnType<typeof setTimeout>;
  remaining: number;
  startedAt: number;
}

const MAX_VISIBLE_TOASTS = 5;
const DEFAULT_TOAST_DURATION = 4000;
const ERROR_TOAST_DURATION = 6000;

const toastTimers = new Map<string, ToastTimerEntry>();
let toastSequence = 0;

function clearToastTimer(id: string) {
  const entry = toastTimers.get(id);
  if (entry) {
    clearTimeout(entry.timer);
    toastTimers.delete(id);
  }
}

function createToastId(): string {
  toastSequence += 1;
  return `tara-toast-${Date.now()}-${toastSequence}`;
}

/**
 * Global Crystal Glass toast notification composable.
 * Works across Public Portfolio, Admin CMS, and Design System without requiring `<UApp>`.
 */
export function useAppToast() {
  const toasts = useState<AppToastItem[]>('tara-app-toasts', () => []);

  function dismiss(id: string) {
    clearToastTimer(id);
    toasts.value = toasts.value.filter((item) => item.id !== id);
  }

  function scheduleDismiss(id: string, duration: number) {
    if (!import.meta.client || duration <= 0) {
      return;
    }

    clearToastTimer(id);
    const timer = setTimeout(() => {
      dismiss(id);
    }, duration);

    toastTimers.set(id, {
      timer,
      remaining: duration,
      startedAt: Date.now(),
    });
  }

  function pause(id: string) {
    if (!import.meta.client) {
      return;
    }

    const entry = toastTimers.get(id);
    if (!entry) {
      return;
    }

    clearTimeout(entry.timer);
    const elapsed = Date.now() - entry.startedAt;
    entry.remaining = Math.max(0, entry.remaining - elapsed);
  }

  function resume(id: string) {
    if (!import.meta.client) {
      return;
    }

    const entry = toastTimers.get(id);
    if (!entry) {
      return;
    }

    if (entry.remaining <= 0) {
      dismiss(id);
      return;
    }

    const remaining = entry.remaining;
    const timer = setTimeout(() => {
      dismiss(id);
    }, remaining);

    toastTimers.set(id, {
      timer,
      remaining,
      startedAt: Date.now(),
    });
  }

  function show(options: AppToastOptions): string {
    const tone: AppToastTone = options.tone ?? 'info';
    const defaultDuration = tone === 'error' ? ERROR_TOAST_DURATION : DEFAULT_TOAST_DURATION;
    const duration = options.duration ?? defaultDuration;
    const id = createToastId();

    const nextItem: AppToastItem = {
      id,
      title: options.title,
      description: options.description,
      tone,
      duration,
      createdAt: Date.now(),
    };

    const nextList = [...toasts.value, nextItem];
    if (nextList.length > MAX_VISIBLE_TOASTS) {
      const overflowCount = nextList.length - MAX_VISIBLE_TOASTS;
      const evicted = nextList.slice(0, overflowCount);
      for (const item of evicted) {
        clearToastTimer(item.id);
      }
      toasts.value = nextList.slice(overflowCount);
    } else {
      toasts.value = nextList;
    }

    scheduleDismiss(id, duration);
    return id;
  }

  function success(title: string, description?: string, duration?: number): string {
    return show({ title, description, tone: 'success', duration });
  }

  function error(title: string, description?: string, duration?: number): string {
    return show({ title, description, tone: 'error', duration });
  }

  function warning(title: string, description?: string, duration?: number): string {
    return show({ title, description, tone: 'warning', duration });
  }

  function info(title: string, description?: string, duration?: number): string {
    return show({ title, description, tone: 'info', duration });
  }

  function fromError(
    err: unknown,
    fallbackTitle = 'Action failed',
    fallbackDescription = 'Something went wrong.',
  ): string {
    let description = fallbackDescription;
    if (err instanceof ApiClientError && err.message) {
      description = err.message;
    } else if (err instanceof Error && err.message) {
      description = err.message;
    }

    return error(fallbackTitle, description);
  }

  function clear() {
    for (const item of toasts.value) {
      clearToastTimer(item.id);
    }
    toasts.value = [];
  }

  return {
    toasts: readonly(toasts),
    show,
    success,
    error,
    warning,
    info,
    fromError,
    pause,
    resume,
    dismiss,
    clear,
  };
}
