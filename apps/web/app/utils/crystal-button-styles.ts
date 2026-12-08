/**
 * CrystalButton look & feel: every Tailwind class string for the button lives here,
 * so redesigning a variant/size/shape only touches this file.
 */
export type CrystalButtonVariant =
  | 'crystal'
  | 'primary'
  | 'glass'
  | 'hud'
  | 'chrome'
  | 'holo-outline'
  | 'ghost';

export type CrystalButtonShape = 'soft' | 'pill' | 'chamfer';

export type CrystalButtonSize = 'sm' | 'md' | 'lg';

/** 'primary' is an alias of 'crystal'. */
export type ResolvedCrystalButtonVariant = Exclude<CrystalButtonVariant, 'primary'>;

export function resolveCrystalButtonVariant(variant: CrystalButtonVariant): ResolvedCrystalButtonVariant {
  return variant === 'primary' ? 'crystal' : variant;
}

export const CRYSTAL_BUTTON_BASE_CLASS = [
  'crystal-btn-root group relative isolate overflow-hidden',
  'inline-flex items-center justify-center font-medium',
  'cursor-pointer select-none',
  'transition-[box-shadow,border-color,background-color,filter,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
  'active:scale-[0.96] active:duration-100',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent-primary)',
  'disabled:opacity-45 disabled:pointer-events-none',
].join(' ');

export function crystalButtonShapeClass(shape: CrystalButtonShape, size: CrystalButtonSize): string {
  if (shape === 'pill') return 'rounded-full';
  if (shape === 'chamfer') return 'glass-chamfer-sm rounded-none';
  switch (size) {
    case 'sm':
      return 'rounded-xl';
    case 'lg':
      return 'rounded-2xl';
    case 'md':
    default:
      return 'rounded-xl';
  }
}

export function crystalButtonSizeClass(size: CrystalButtonSize): string {
  switch (size) {
    case 'sm':
      return 'px-3.5 py-2 text-xs gap-1.5';
    case 'lg':
      return 'px-7 py-3.5 text-sm gap-2.5';
    case 'md':
    default:
      return 'px-5 py-2.5 text-sm gap-2';
  }
}

export function crystalButtonVariantClass(variant: ResolvedCrystalButtonVariant): string {
  switch (variant) {
    case 'glass':
      return [
        'text-(--ink-primary) backdrop-blur-xl',
        'border border-(--glass-border) bg-(--glass-bg)',
        'shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_10px_24px_-10px_rgba(15,27,45,0.16)]',
        'dark:border-(--glass-border) dark:bg-(--glass-bg-strong)',
        'dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_10px_24px_-8px_rgba(2,6,23,0.55)]',
        'hover:border-(--glass-border-accent) hover:bg-(--glass-bg-strong) dark:hover:bg-[#132245]',
        'hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_0_30px_-5px_var(--accent-glow)]',
        'dark:hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_0_30px_-5px_var(--accent-glow)]',
      ].join(' ');

    case 'hud':
      return [
        'font-mono uppercase tracking-widest text-(--accent-primary)',
        'border border-(--accent-primary)/35 bg-(--accent-primary)/[0.08] backdrop-blur-md',
        'shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] dark:shadow-[inset_0_1px_0_rgba(125,211,252,0.18)]',
        'hover:border-(--accent-primary)/85 hover:bg-(--accent-primary)/[0.15]',
        'hover:shadow-[0_0_28px_-4px_var(--accent-glow),inset_0_0_14px_var(--accent-glow)]',
      ].join(' ');

    case 'chrome':
      return [
        'font-semibold text-slate-900 dark:text-slate-50',
        'bg-gradient-to-b from-white via-sky-50/95 to-sky-100/90 dark:from-slate-600/90 dark:via-slate-800/95 dark:to-slate-900',
        'border border-sky-200/80 dark:border-sky-200/25',
        'shadow-[inset_0_1.5px_0_rgba(255,255,255,0.95),0_10px_24px_-10px_rgba(15,27,45,0.22)]',
        'dark:shadow-[inset_0_1.5px_0_rgba(224,242,254,0.35),0_12px_26px_-8px_rgba(2,6,23,0.75)]',
        'hover:brightness-105 hover:border-sky-300 dark:hover:border-sky-300/45',
        'hover:shadow-[inset_0_1.5px_0_rgba(255,255,255,1),0_14px_30px_-6px_var(--accent-glow)]',
        'dark:hover:shadow-[inset_0_1.5px_0_rgba(224,242,254,0.55),0_14px_30px_-6px_var(--accent-glow)]',
      ].join(' ');

    case 'holo-outline':
      return [
        'bg-(--glass-bg)/60 backdrop-blur-xl text-(--ink-primary)',
        'hover:bg-(--glass-bg-strong) hover:shadow-[0_0_32px_-4px_var(--accent-glow)]',
      ].join(' ');

    case 'ghost':
      return [
        'border border-transparent text-(--ink-secondary)',
        'hover:text-(--ink-primary) hover:bg-(--glass-bg) hover:border-(--glass-border)',
      ].join(' ');

    case 'crystal':
    default:
      return [
        'bg-gradient-to-br from-(--accent-primary) via-(--accent-primary) to-(--accent-secondary) dark:from-sky-500 dark:via-cyan-500 dark:to-violet-600 text-white',
        'border border-white/25 dark:border-cyan-300/45',
        'shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_10px_30px_-6px_var(--accent-glow)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_12px_32px_-6px_rgba(41,199,255,0.45)]',
        'hover:brightness-110 hover:shadow-[inset_0_1px_1px_rgba(255,255,255,0.65),0_16px_38px_-4px_var(--accent-glow)]',
      ].join(' ');
  }
}
