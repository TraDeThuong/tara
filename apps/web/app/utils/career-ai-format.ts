import type {
  AnalysisConfidence,
  ApplicationVerdict,
  EvidenceSourceType,
  ScoringCategory,
} from '@tara/contracts';

export function formatScoringCategoryLabel(category: ScoringCategory): string {
  switch (category) {
    case 'TECHNICAL_SKILLS':
      return 'Technical Skills';
    case 'WORK_EXPERIENCE':
      return 'Work Experience';
    case 'PROJECT_EXPERIENCE':
      return 'Project Experience';
    case 'EDUCATION_CERTIFICATIONS':
      return 'Education & Certs';
    case 'LANGUAGE_OTHER':
      return 'Language & Other';
  }
}

export function getScoreTone(score: number): {
  badgeColor: 'success' | 'primary' | 'warning' | 'error';
  barClass: string;
  ringStroke: string;
  label: string;
} {
  if (score >= 80) {
    return {
      badgeColor: 'success',
      barClass: 'bg-emerald-500',
      ringStroke: '#10b981',
      label: 'Strong Match',
    };
  }
  if (score >= 60) {
    return {
      badgeColor: 'primary',
      barClass: 'bg-sky-500',
      ringStroke: '#0ea5e9',
      label: 'Good Potential',
    };
  }
  if (score >= 40) {
    return {
      badgeColor: 'warning',
      barClass: 'bg-amber-500',
      ringStroke: '#f59e0b',
      label: 'Partial Fit',
    };
  }
  return {
    badgeColor: 'error',
    barClass: 'bg-rose-500',
    ringStroke: '#f43f5e',
    label: 'Significant Gaps',
  };
}

export function getVerdictMeta(verdict: ApplicationVerdict): {
  label: string;
  color: 'success' | 'primary' | 'warning' | 'error';
  icon: string;
} {
  switch (verdict) {
    case 'STRONG_YES':
      return {
        label: 'Strong Yes — Apply Immediately',
        color: 'success',
        icon: 'i-lucide-rocket',
      };
    case 'YES_WITH_TAILORING':
      return {
        label: 'Yes — Apply with Tailored CV',
        color: 'primary',
        icon: 'i-lucide-check-circle-2',
      };
    case 'STRETCH':
      return {
        label: 'Stretch Role — Address Key Gaps',
        color: 'warning',
        icon: 'i-lucide-trending-up',
      };
    case 'NOT_RECOMMENDED_YET':
      return {
        label: 'Not Recommended Yet',
        color: 'error',
        icon: 'i-lucide-shield-alert',
      };
  }
}

export function getConfidenceColor(
  confidence: AnalysisConfidence,
): 'success' | 'warning' | 'error' {
  switch (confidence) {
    case 'HIGH':
      return 'success';
    case 'MEDIUM':
      return 'warning';
    case 'LOW':
      return 'error';
  }
}

export function formatAnalysisCost(costUsd: number | null): string {
  if (costUsd === null) return 'n/a';
  if (costUsd === 0) return '$0.00';
  return `$${costUsd.toFixed(5)}`;
}

export interface ResolvedSnapshotEntity {
  title: string;
  subtitle: string | null;
  details: string[];
  adminRoute: string;
}

export function resolveSnapshotEntity(
  snapshotJson: Record<string, unknown>,
  sourceType: EvidenceSourceType,
  sourceId: string,
): ResolvedSnapshotEntity | null {
  if (sourceType === 'PROFILE') {
    const profile = snapshotJson.profile as Record<string, unknown> | null | undefined;
    if (profile && profile.id === sourceId) {
      return {
        title: String(profile.fullName ?? 'Owner Profile'),
        subtitle: typeof profile.headline === 'string' ? profile.headline : null,
        details: [
          typeof profile.location === 'string' ? `Location: ${profile.location}` : '',
          typeof profile.bioShort === 'string' ? profile.bioShort : '',
        ].filter(Boolean),
        adminRoute: '/admin',
      };
    }
    return null;
  }

  const listMap: Record<
    Exclude<EvidenceSourceType, 'PROFILE'>,
    { key: string; route: string }
  > = {
    SKILL: { key: 'skills', route: '/admin/skills' },
    EXPERIENCE: { key: 'experiences', route: '/admin/experiences' },
    PROJECT: { key: 'projects', route: '/admin/projects' },
    EDUCATION: { key: 'education', route: '/admin/education' },
    CERTIFICATION: { key: 'certifications', route: '/admin/certifications' },
  };

  const mapping = listMap[sourceType];
  const rawList = snapshotJson[mapping.key];
  if (!Array.isArray(rawList)) return null;

  const match = rawList.find(
    (entry): entry is Record<string, unknown> =>
      typeof entry === 'object' &&
      entry !== null &&
      (entry as Record<string, unknown>).id === sourceId,
  );
  if (!match) return null;

  switch (sourceType) {
    case 'SKILL':
      return {
        title: String(match.name ?? 'Skill'),
        subtitle: `${String(match.category ?? '')} · ${String(match.proficiency ?? '')}`,
        details: [`Status: ${String(match.status ?? 'UNKNOWN')}`],
        adminRoute: mapping.route,
      };
    case 'EXPERIENCE': {
      const achievements = Array.isArray(match.achievements)
        ? match.achievements.slice(0, 3).map(String)
        : [];
      return {
        title: `${String(match.role ?? 'Role')} @ ${String(match.company ?? 'Company')}`,
        subtitle: `${String(match.startDate ?? '?')} → ${match.isCurrent ? 'Present' : String(match.endDate ?? '?')}`,
        details: [
          typeof match.summary === 'string' ? match.summary : '',
          ...achievements,
        ].filter(Boolean),
        adminRoute: mapping.route,
      };
    }
    case 'PROJECT': {
      const stack = Array.isArray(match.techStack)
        ? match.techStack.map(String).join(', ')
        : '';
      return {
        title: String(match.title ?? 'Project'),
        subtitle: typeof match.role === 'string' ? `Role: ${match.role}` : null,
        details: [
          typeof match.summary === 'string' ? match.summary : '',
          stack ? `Tech stack: ${stack}` : '',
        ].filter(Boolean),
        adminRoute: mapping.route,
      };
    }
    case 'EDUCATION':
      return {
        title: `${String(match.degree ?? 'Degree')} — ${String(match.institution ?? 'Institution')}`,
        subtitle: typeof match.fieldOfStudy === 'string' ? match.fieldOfStudy : null,
        details: [
          `${String(match.startDate ?? '?')} → ${match.isCurrent ? 'Present' : String(match.endDate ?? '?')}`,
        ],
        adminRoute: mapping.route,
      };
    case 'CERTIFICATION':
      return {
        title: String(match.name ?? 'Certification'),
        subtitle: String(match.issuer ?? ''),
        details: [
          match.issueDate ? `Issued: ${String(match.issueDate)}` : '',
          match.credentialId ? `Credential ID: ${String(match.credentialId)}` : '',
        ].filter(Boolean),
        adminRoute: mapping.route,
      };
  }
}
