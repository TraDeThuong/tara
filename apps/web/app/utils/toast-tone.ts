import type { AppToastTone } from '~/composables/useAppToast';

/** Tailwind classes per toast tone (border, glow, aura, icon box, progress bar). Edit here to restyle toasts. */
export function toastToneClasses(tone: AppToastTone) {
  switch (tone) {
    case 'success':
      return {
        border: 'border-emerald-500/40',
        glow: 'from-emerald-500/20 via-emerald-400/5 to-transparent',
        aura: 'bg-emerald-400/30',
        iconWrap:
          'border-emerald-400/40 bg-emerald-500/15 text-(--status-success) shadow-[0_0_15px_-3px_rgba(16,185,129,0.4)]',
        progress: 'bg-gradient-to-r from-emerald-400 to-teal-300',
      };
    case 'error':
      return {
        border: 'border-red-500/45',
        glow: 'from-red-500/25 via-rose-500/5 to-transparent',
        aura: 'bg-red-500/35',
        iconWrap:
          'border-red-400/45 bg-red-500/15 text-(--status-danger) shadow-[0_0_15px_-3px_rgba(239,68,68,0.45)]',
        progress: 'bg-gradient-to-r from-red-500 to-rose-400',
      };
    case 'warning':
      return {
        border: 'border-amber-500/45',
        glow: 'from-amber-500/20 via-orange-400/5 to-transparent',
        aura: 'bg-amber-400/30',
        iconWrap:
          'border-amber-400/40 bg-amber-500/15 text-(--status-warning) shadow-[0_0_15px_-3px_rgba(245,158,11,0.4)]',
        progress: 'bg-gradient-to-r from-amber-400 to-yellow-300',
      };
    case 'info':
    default:
      return {
        border: 'border-(--glass-border-accent)',
        glow: 'from-(--accent-primary)/20 via-sky-400/5 to-transparent',
        aura: 'bg-(--accent-primary)/30',
        iconWrap:
          'border-(--glass-border-accent) bg-(--accent-primary)/15 text-(--accent-primary) shadow-[0_0_15px_-3px_rgba(56,189,248,0.35)]',
        progress: 'bg-gradient-to-r from-(--accent-primary) to-indigo-400',
      };
  }
}
