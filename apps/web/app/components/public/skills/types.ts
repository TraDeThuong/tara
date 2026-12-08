import type { SkillDto, SkillProficiency } from '@tara/contracts';

export interface SkillCategoryGroup {
  category: string;
  items: SkillDto[];
}

export type HudSlotRole = 'left' | 'center' | 'right';

export interface TierBreakdown {
  core: number;
  proficient: number;
  exploring: number;
}

export function computeTierBreakdown(items: SkillDto[]): TierBreakdown {
  const counts: Record<SkillProficiency, number> = {
    CORE: 0,
    PROFICIENT: 0,
    EXPLORING: 0,
  };
  for (const skill of items) {
    counts[skill.proficiency] += 1;
  }
  return {
    core: counts.CORE,
    proficient: counts.PROFICIENT,
    exploring: counts.EXPLORING,
  };
}

/** Role a recycled HUD slot currently plays on the screen ring. */
export type HudRole = HudSlotRole | 'hidden';

/** What one HUD slot displays: the category plus its position in the list. */
export interface HudSlotContent {
  group: SkillCategoryGroup;
  index: number;
  total: number;
}
