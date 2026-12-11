/**
 * Theme-aware colours for ECharts (canvas cannot read CSS variables).
 * Values mirror the `--tone-*` and `--ink-*` tokens in `assets/css/main.css`;
 * keep both in sync when the palette changes.
 */
const PALETTE = {
  light: {
    success: '#047857',
    warning: '#B45309',
    danger: '#BE123C',
    info: '#0369A1',
    accent: '#6D28D9',
    signal: '#0E7490',
    inkPrimary: '#0F1B2D',
    inkSecondary: '#334766',
    gridLine: 'rgba(15, 27, 45, 0.10)',
    track: 'rgba(15, 27, 45, 0.04)',
    tooltipBg: 'rgba(255, 255, 255, 0.97)',
    tooltipBorder: 'rgba(15, 27, 45, 0.12)',
    pointBorder: '#FFFFFF',
  },
  dark: {
    success: '#34D399',
    warning: '#FBBF24',
    danger: '#FB7185',
    info: '#38BDF8',
    accent: '#A78BFA',
    signal: '#22D3EE',
    inkPrimary: '#F8FBFF',
    inkSecondary: '#C9DBEF',
    gridLine: 'rgba(140, 163, 196, 0.16)',
    track: 'rgba(140, 163, 196, 0.06)',
    tooltipBg: 'rgba(13, 22, 43, 0.95)',
    tooltipBorder: 'rgba(56, 189, 248, 0.24)',
    pointBorder: '#0F1A33',
  },
} as const;

/** Convert `#RRGGBB` to `rgba()` with the given alpha. */
export function withAlpha(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export function useChartTheme() {
  const colorMode = useColorMode();
  return computed(() => {
    const isDark = colorMode.value === 'dark';
    return { isDark, ...(isDark ? PALETTE.dark : PALETTE.light) };
  });
}
