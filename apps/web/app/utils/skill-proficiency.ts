import type { SkillProficiency } from '@tara/contracts';

export interface SkillProficiencyMeta {
  color: 'primary' | 'success' | 'secondary';
  /** Filled segments in the 3-segment power bar. */
  level: 1 | 2 | 3;
  label: string;
  barClass: string;
  glowColor: string;
}

/** Soft glow derived from a design token (see `assets/css/main.css`). */
const glow = (token: string, pct: number) => `color-mix(in srgb, var(${token}) ${pct}%, transparent)`;

/**
 * Visual tokens for each proficiency tier (shared by skill card, list row and form preview).
 * Only design-system tokens are used: CORE → accent-primary, PROFICIENT → status-success,
 * EXPLORING → accent-secondary.
 */
export function proficiencyMeta(proficiency: SkillProficiency): SkillProficiencyMeta {
  switch (proficiency) {
    case 'CORE':
      return {
        color: 'primary',
        level: 3,
        label: 'CORE ARCHITECTURE',
        barClass: 'bg-(--accent-primary) shadow-[0_0_8px_var(--accent-primary)]',
        glowColor: glow('--accent-primary', 22),
      };
    case 'EXPLORING':
      return {
        color: 'secondary',
        level: 1,
        label: 'R&D / EXPLORING',
        barClass: 'bg-(--accent-secondary) shadow-[0_0_8px_var(--accent-secondary)]',
        glowColor: glow('--accent-secondary', 20),
      };
    case 'PROFICIENT':
    default:
      return {
        color: 'success',
        level: 2,
        label: 'PRODUCTION READY',
        barClass: 'bg-(--status-success) shadow-[0_0_8px_var(--status-success)]',
        glowColor: glow('--status-success', 18),
      };
  }
}
