import {
  INSIGHTS_SCHEMA_VERSION,
  INSIGHTS_SCORING_ENGINE_VERSION,
  SKILL_FEATURED_MAX,
  type InsightsAuditChecklistItem,
  type InsightsCareerAiCrossSignals,
  type InsightsCoreStackItem,
  type InsightsCredentialAlert,
  type InsightsMatchedSourceRef,
  type InsightsProvenSkillItem,
  type InsightsRecentGrowthEvent,
  type InsightsSkillCategoryStat,
  type InsightsUnlistedTechItem,
  type InsightsUnprovenSkillItem,
  type PortfolioInsightsDeterministic,
} from '@tara/contracts';
import {
  expandTechTerms,
  extractKnownTech,
  normalizeTechToken,
  techTermsOf,
  textMentionsTerm,
} from '../../shared/tech/tech-terms.js';
import type { PublishedPortfolioSnapshot } from './published-snapshot.port.js';

export { normalizeTechToken };

const QUANTIFIED_IMPACT_REGEX =
  /(?:\b\d+(?:[.,]\d+)?\s*(?:[%+]|(?:x|ms|s|sec|secs|min|mins|hr|hrs|k|m|b|users?|clients?|requests?|req\/s|rps|tokens?|gb|mb|kb|projects?|repos?|endpoints?|days?|weeks?|months?|years?)\b)|\$\s*\d+(?:[.,]\d+)?)/i;

export function isQuantifiedAchievement(text: string): boolean {
  return QUANTIFIED_IMPACT_REGEX.test(text);
}

const INTERNSHIP_ROLE_REGEX =
  /\b(intern|internship|trainee|apprentice|co-?op)\b|(?:^|[\s/(\-_])(?:thực\s*tập|thuc\s*tap)(?=$|[\s/)\-_.,])/i;

export function isInternshipRole(role: string): boolean {
  return INTERNSHIP_ROLE_REGEX.test(role.trim());
}

/**
 * Compute merged calendar months across work experience periods so overlapping roles
 * are not double-counted.
 */
export function computeMergedExperienceMonths(
  experiences: Array<{ startDate: string; endDate: string | null; isCurrent: boolean }>,
  now: Date,
): number {
  const intervals: Array<{ start: number; end: number }> = [];

  for (const exp of experiences) {
    if (!exp.startDate) continue;
    const startMs = Date.parse(`${exp.startDate}T00:00:00.000Z`);
    if (Number.isNaN(startMs)) continue;
    // A past role without an end date has an unknown duration; never assume "until today".
    if (!exp.isCurrent && !exp.endDate) continue;

    const endMs = exp.isCurrent
      ? now.getTime()
      : Date.parse(`${exp.endDate}T00:00:00.000Z`);
    if (Number.isNaN(endMs) || endMs < startMs) continue;

    intervals.push({ start: startMs, end: endMs });
  }

  if (intervals.length === 0) return 0;

  intervals.sort((a, b) => a.start - b.start);

  const merged: Array<{ start: number; end: number }> = [];
  for (const current of intervals) {
    const last = merged[merged.length - 1];
    if (!last || current.start > last.end) {
      merged.push({ ...current });
    } else if (current.end > last.end) {
      last.end = current.end;
    }
  }

  const MS_PER_MONTH = 1000 * 60 * 60 * 24 * 30.4375;
  let totalMs = 0;
  for (const block of merged) {
    totalMs += block.end - block.start;
  }

  return Math.max(1, Math.round(totalMs / MS_PER_MONTH));
}

export interface DeterministicInsightsExtras {
  recentRevisions: InsightsRecentGrowthEvent[];
  careerAiCrossSignals: InsightsCareerAiCrossSignals;
  now?: Date;
}

export function computeDeterministicInsights(
  snapshot: PublishedPortfolioSnapshot,
  publishedSnapshotHash: string,
  extras: DeterministicInsightsExtras,
): PortfolioInsightsDeterministic {
  const now = extras.now ?? new Date();
  const computedAt = now.toISOString();

  // ---------------------------------------------------------------------------
  // 1. Skill ↔ Experience/Project Cross-Check
  // ---------------------------------------------------------------------------
  const evidenceByTech = new Map<
    string,
    { displayName: string; sources: InsightsMatchedSourceRef[] }
  >();

  const registerTechEvidence = (
    techList: string[],
    source: InsightsMatchedSourceRef,
  ) => {
    const seenNormalizedForSource = new Set<string>();
    for (const rawTech of techList) {
      const trimmed = rawTech.trim();
      if (!trimmed) continue;
      const norm = normalizeTechToken(trimmed);
      if (!norm || seenNormalizedForSource.has(norm)) continue;
      seenNormalizedForSource.add(norm);

      const existing = evidenceByTech.get(norm);
      if (existing) {
        existing.sources.push(source);
      } else {
        evidenceByTech.set(norm, {
          displayName: trimmed,
          sources: [source],
        });
      }
    }
  };

  for (const exp of snapshot.experiences) {
    registerTechEvidence(exp.techStack, {
      sourceType: 'EXPERIENCE',
      sourceId: exp.id,
      title: `${exp.role} @ ${exp.company}`,
    });
  }

  for (const proj of snapshot.projects) {
    registerTechEvidence(proj.techStack, {
      sourceType: 'PROJECT',
      sourceId: proj.id,
      title: proj.title,
    });
  }

  // Everything each role/project demonstrates: its tech stack plus its own prose.
  const proofSources = [
    ...snapshot.experiences.map((exp) => ({
      source: {
        sourceType: 'EXPERIENCE' as const,
        sourceId: exp.id,
        title: `${exp.role} @ ${exp.company}`,
      },
      techStack: exp.techStack,
      text: [exp.summary, ...exp.achievements, ...exp.techStack].join(' \n '),
    })),
    ...snapshot.projects.map((proj) => ({
      source: { sourceType: 'PROJECT' as const, sourceId: proj.id, title: proj.title },
      techStack: proj.techStack,
      text: [proj.summary, proj.description, ...proj.contributions, ...proj.techStack].join(' \n '),
    })),
  ].map(({ source, techStack, text }) => ({
    source,
    text,
    terms: expandTechTerms([
      ...techStack.flatMap((tech) => [...techTermsOf(tech)]),
      ...extractKnownTech(text),
    ]),
  }));

  const findSkillProof = (skillName: string): InsightsMatchedSourceRef[] => {
    const terms = [...techTermsOf(skillName)];
    return proofSources
      .filter((proof) =>
        terms.some((term) => proof.terms.has(term) || textMentionsTerm(proof.text, term)),
      )
      .map((proof) => proof.source);
  };

  const provenSkills: InsightsProvenSkillItem[] = [];
  const unprovenSkills: InsightsUnprovenSkillItem[] = [];
  const coreStack: InsightsCoreStackItem[] = [];
  const skillNormSet = new Set<string>();

  const categoryStatsMap = new Map<
    string,
    {
      total: number;
      coreCount: number;
      proficientCount: number;
      exploringCount: number;
      provenCount: number;
    }
  >();

  let coreTotal = 0;
  let proficientTotal = 0;
  let exploringTotal = 0;

  for (const skill of snapshot.skills) {
    for (const term of techTermsOf(skill.name)) skillNormSet.add(term);

    const matchedSources = findSkillProof(skill.name);
    const proofCount = matchedSources.length;

    if (skill.proficiency === 'CORE') coreTotal += 1;
    else if (skill.proficiency === 'PROFICIENT') proficientTotal += 1;
    else exploringTotal += 1;

    const catEntry = categoryStatsMap.get(skill.category) ?? {
      total: 0,
      coreCount: 0,
      proficientCount: 0,
      exploringCount: 0,
      provenCount: 0,
    };
    catEntry.total += 1;
    if (skill.proficiency === 'CORE') catEntry.coreCount += 1;
    else if (skill.proficiency === 'PROFICIENT') catEntry.proficientCount += 1;
    else catEntry.exploringCount += 1;
    if (proofCount > 0) catEntry.provenCount += 1;
    categoryStatsMap.set(skill.category, catEntry);

    if (skill.featured) {
      coreStack.push({
        id: skill.id,
        name: skill.name,
        category: skill.category,
        proficiency: skill.proficiency,
        proofCount,
      });
    }

    if (proofCount > 0) {
      provenSkills.push({
        id: skill.id,
        name: skill.name,
        category: skill.category,
        proficiency: skill.proficiency,
        proofCount,
        matchedSources,
      });
    } else {
      unprovenSkills.push({
        id: skill.id,
        name: skill.name,
        category: skill.category,
        proficiency: skill.proficiency,
      });
    }
  }

  const unlistedTech: InsightsUnlistedTechItem[] = [];
  for (const [norm, entry] of evidenceByTech.entries()) {
    if (![...techTermsOf(entry.displayName), norm].some((term) => skillNormSet.has(term))) {
      unlistedTech.push({
        name: entry.displayName,
        count: entry.sources.length,
        matchedSources: entry.sources,
      });
    }
  }
  unlistedTech.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const byCategory: InsightsSkillCategoryStat[] = Array.from(
    categoryStatsMap.entries(),
  ).map(([category, stats]) => ({
    category,
    ...stats,
  }));

  const evidenceCoveragePercent =
    snapshot.skills.length > 0
      ? Math.round((provenSkills.length / snapshot.skills.length) * 100)
      : 0;

  // ---------------------------------------------------------------------------
  // 2. Experience & Project Depth
  // ---------------------------------------------------------------------------
  let totalAchievements = 0;
  let quantifiedAchievementsCount = 0;
  let currentRoles = 0;

  for (const exp of snapshot.experiences) {
    if (exp.isCurrent) currentRoles += 1;
    for (const item of exp.achievements) {
      if (!item.trim()) continue;
      totalAchievements += 1;
      if (isQuantifiedAchievement(item)) {
        quantifiedAchievementsCount += 1;
      }
    }
  }
  // Measured project contributions count as impact too; plain ones are descriptions of
  // scope, so they must not dilute the achievement ratio.
  for (const proj of snapshot.projects) {
    const quantified = proj.contributions.filter(isQuantifiedAchievement).length;
    totalAchievements += quantified;
    quantifiedAchievementsCount += quantified;
  }

  const internExperiences = snapshot.experiences.filter((exp) =>
    isInternshipRole(exp.role),
  );
  const nonInternExperiences = snapshot.experiences.filter(
    (exp) => !isInternshipRole(exp.role),
  );

  const experienceDepth = {
    totalRoles: snapshot.experiences.length,
    currentRoles,
    totalExperienceMonths: computeMergedExperienceMonths(snapshot.experiences, now),
    nonInternExperienceMonths: computeMergedExperienceMonths(nonInternExperiences, now),
    internExperienceMonths: computeMergedExperienceMonths(internExperiences, now),
    internRoles: internExperiences.length,
    totalAchievements,
    quantifiedAchievementsCount,
    quantifiedRatioPercent:
      totalAchievements > 0
        ? Math.round((quantifiedAchievementsCount / totalAchievements) * 100)
        : 0,
  };

  const byContext = {
    PERSONAL: 0,
    ACADEMIC: 0,
    WORK: 0,
    FREELANCE: 0,
  };
  let featuredProjects = 0;
  let teamCount = 0;
  let soloCount = 0;
  let withLiveUrl = 0;
  let withRepoUrl = 0;
  let withVideo = 0;
  let withContributions = 0;
  let withTimeline = 0;
  let detailedCaseStudyCount = 0;

  for (const proj of snapshot.projects) {
    byContext[proj.context] += 1;
    if (proj.featured) featuredProjects += 1;
    if (proj.teamSize && proj.teamSize > 1) teamCount += 1;
    else soloCount += 1;
    if (proj.liveUrl) withLiveUrl += 1;
    if (proj.repoUrl) withRepoUrl += 1;
    if (proj.videoUrl) withVideo += 1;
    if (proj.contributions.length > 0) withContributions += 1;
    if (proj.startDate) withTimeline += 1;
    if (proj.description.trim().length >= 500) detailedCaseStudyCount += 1;
  }

  const projectDepth = {
    totalProjects: snapshot.projects.length,
    featuredCount: featuredProjects,
    teamCount,
    soloCount,
    byContext,
    withLiveUrl,
    withRepoUrl,
    withVideo,
    withContributions,
    withTimeline,
    detailedCaseStudyCount,
  };

  // ---------------------------------------------------------------------------
  // 3. Credentials & Journal Health
  // ---------------------------------------------------------------------------
  const activeEducationCount = snapshot.education.filter((e) => e.isCurrent).length;
  const nowMs = now.getTime();
  const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;

  let validCerts = 0;
  let expiringSoonCerts = 0;
  let expiredCerts = 0;
  let verifiedUrlCerts = 0;
  let withImageCerts = 0;
  let activeVerifiedCerts = 0;
  const alerts: InsightsCredentialAlert[] = [];

  for (const cert of snapshot.certifications) {
    if (cert.credentialUrl) verifiedUrlCerts += 1;
    if (cert.hasImage) withImageCerts += 1;
    const hasProof = Boolean(cert.credentialUrl || cert.hasImage);

    if (!cert.expiryDate) {
      validCerts += 1;
      if (hasProof) activeVerifiedCerts += 1;
      continue;
    }

    const expiryMs = Date.parse(`${cert.expiryDate}T23:59:59.999Z`);
    if (Number.isNaN(expiryMs)) {
      validCerts += 1;
      if (hasProof) activeVerifiedCerts += 1;
      continue;
    }

    if (expiryMs < nowMs) {
      expiredCerts += 1;
      alerts.push({
        id: cert.id,
        name: cert.name,
        status: 'EXPIRED',
        expiryDate: cert.expiryDate,
      });
    } else if (expiryMs - nowMs <= ninetyDaysMs) {
      expiringSoonCerts += 1;
      if (hasProof) activeVerifiedCerts += 1;
      alerts.push({
        id: cert.id,
        name: cert.name,
        status: 'EXPIRING_SOON',
        expiryDate: cert.expiryDate,
      });
    } else {
      validCerts += 1;
      if (hasProof) activeVerifiedCerts += 1;
    }
  }

  const credentialsHealth = {
    educationCount: snapshot.education.length,
    activeEducationCount,
    certificationCount: snapshot.certifications.length,
    validCerts,
    expiringSoonCerts,
    expiredCerts,
    verifiedUrlCerts,
    withImageCerts,
    alerts,
  };

  let totalReadingMinutes = 0;
  let featuredPosts = 0;
  let articleCount = 0;
  let principlePostCount = 0;
  let evidenceBackedPostsCount = 0;
  let latestPostMs: number | null = null;
  const journalCategoryMap = new Map<string, number>();

  for (const post of snapshot.journalPosts) {
    totalReadingMinutes += post.readingTimeMinutes;
    if (post.featured) featuredPosts += 1;
    if (post.kind === 'PRINCIPLE') principlePostCount += 1;
    else articleCount += 1;
    if ((post.linkedEvidenceCount ?? 0) > 0) evidenceBackedPostsCount += 1;

    journalCategoryMap.set(
      post.category,
      (journalCategoryMap.get(post.category) ?? 0) + 1,
    );

    const postMs = Date.parse(`${post.publishedAt}T00:00:00.000Z`);
    if (!Number.isNaN(postMs) && (latestPostMs === null || postMs > latestPostMs)) {
      latestPostMs = postMs;
    }
  }

  const daysSinceLastPost =
    latestPostMs !== null
      ? Math.max(0, Math.floor((nowMs - latestPostMs) / (1000 * 60 * 60 * 24)))
      : null;

  const journalMetrics = {
    hasPublishedProfile: snapshot.journalProfile !== null,
    valuesCount: snapshot.journalProfile?.values.length ?? 0,
    horizonsCount: snapshot.journalProfile?.horizons.length ?? 0,
    totalPosts: snapshot.journalPosts.length,
    articleCount,
    principlePostCount,
    evidenceBackedPostsCount,
    featuredPosts,
    totalReadingMinutes,
    daysSinceLastPost,
    byCategory: Array.from(journalCategoryMap.entries()).map(([category, count]) => ({
      category,
      count,
    })),
  };

  // ---------------------------------------------------------------------------
  // 4. Completeness Scoring (Max 100 pts) & Rule-Based Audit Checklist
  // ---------------------------------------------------------------------------
  let profileScore = 0;
  if (snapshot.profile) {
    profileScore += 6; // Core identity & headline
    if (snapshot.profile.hasAvatar) profileScore += 3;
    if (snapshot.profile.bioLong.trim().length >= 160) profileScore += 3;
    if (snapshot.profile.socialLinksCount >= 2 && snapshot.profile.contactEmail) {
      profileScore += 3;
    } else if (snapshot.profile.socialLinksCount >= 1 || snapshot.profile.contactEmail) {
      profileScore += 1;
    }
  }

  let skillsScore = 0;
  if (snapshot.skills.length >= 6) skillsScore += 8;
  else if (snapshot.skills.length >= 3) skillsScore += 5;
  else if (snapshot.skills.length >= 1) skillsScore += 2;

  if (coreStack.length >= 3) skillsScore += 5;
  else if (coreStack.length >= 1) skillsScore += 2;

  skillsScore += Math.round((evidenceCoveragePercent / 100) * 12);
  skillsScore = Math.min(25, skillsScore);

  let expProjScore = 0;
  if (snapshot.experiences.length >= 2 || experienceDepth.totalExperienceMonths >= 12) {
    expProjScore += 8;
  } else if (snapshot.experiences.length >= 1) {
    expProjScore += 6;
  }

  if (
    quantifiedAchievementsCount >= 3 ||
    (quantifiedAchievementsCount >= 2 && experienceDepth.quantifiedRatioPercent >= 50)
  ) {
    expProjScore += 8;
  } else if (quantifiedAchievementsCount >= 1) {
    expProjScore += 5;
  } else if (totalAchievements >= 1) {
    expProjScore += 2;
  }

  if (snapshot.projects.length >= 3) expProjScore += 8;
  else if (snapshot.projects.length === 2) expProjScore += 6;
  else if (snapshot.projects.length === 1) expProjScore += 3;

  if (snapshot.projects.length > 0) {
    const provenProjects = snapshot.projects.filter(
      (p) => Boolean(p.liveUrl || p.repoUrl || p.videoUrl),
    ).length;
    const provenRatio = provenProjects / snapshot.projects.length;
    expProjScore += Math.round(provenRatio * 8);

    const detailedOrStructuredCount = snapshot.projects.filter(
      (p) =>
        p.description.trim().length >= 500 ||
        (p.contributions.length >= 2 && p.description.trim().length >= 250),
    ).length;
    const detailedRatio = detailedOrStructuredCount / snapshot.projects.length;
    expProjScore += Math.round(detailedRatio * 5);

    const structuredMetaCount = snapshot.projects.filter(
      (p) => Boolean(p.startDate) && p.contributions.length > 0,
    ).length;
    const structuredRatio = structuredMetaCount / snapshot.projects.length;
    expProjScore += Math.round(structuredRatio * 3);
  }
  expProjScore = Math.min(40, expProjScore);

  let credentialsScore = 0;
  if (snapshot.education.length >= 1) credentialsScore += 4;
  const activeCerts = validCerts + expiringSoonCerts;
  if (activeCerts >= 1) credentialsScore += 2;
  if (activeVerifiedCerts >= 1) credentialsScore += 2;
  credentialsScore = Math.min(8, credentialsScore);

  let journalScore = 0;
  if (snapshot.journalProfile) {
    journalScore += 3;
    if (journalMetrics.horizonsCount >= 2 && journalMetrics.valuesCount >= 2) {
      journalScore += 2;
    }
  }
  if (articleCount >= 2) journalScore += 7;
  else if (articleCount === 1 && principlePostCount >= 1) journalScore += 6;
  else if (articleCount === 1) journalScore += 5;
  else if (articleCount === 0 && principlePostCount >= 1) journalScore += 3;
  journalScore = Math.min(12, journalScore);

  const completenessScore = Math.min(
    100,
    profileScore + skillsScore + expProjScore + credentialsScore + journalScore,
  );

  const auditChecklist: InsightsAuditChecklistItem[] = [];

  if (!snapshot.profile) {
    auditChecklist.push({
      id: 'missing-profile',
      severity: 'HIGH',
      area: 'PROFILE',
      title: 'Public profile has not been created',
      detail: 'Recruiters cannot view your portfolio home page until your base profile is saved.',
      fixPath: '/admin',
    });
  } else {
    if (!snapshot.profile.hasAvatar) {
      auditChecklist.push({
        id: 'missing-avatar',
        severity: 'MEDIUM',
        area: 'PROFILE',
        title: 'Add a profile avatar photo',
        detail: 'Uploading a clear portrait improves personal brand trust in the hero visual.',
        fixPath: '/admin',
      });
    }
    if (snapshot.profile.bioLong.trim().length < 160) {
      auditChecklist.push({
        id: 'short-bio-long',
        severity: 'MEDIUM',
        area: 'PROFILE',
        title: 'Expand your detailed bio narrative',
        detail: 'Your long bio is under 160 characters; add domain focus and impact context.',
        fixPath: '/admin',
      });
    }
  }

  if (coreStack.length < 3) {
    auditChecklist.push({
      id: 'low-core-stack',
      severity: 'MEDIUM',
      area: 'SKILLS',
      title: `Highlight more Core Stack skills (${coreStack.length}/${SKILL_FEATURED_MAX})`,
      detail: 'Pinning 3–5 signature skills spotlights your primary strengths in the hero.',
      fixPath: '/admin/skills',
    });
  }

  const coreUnproven = unprovenSkills.filter((s) => s.proficiency === 'CORE');
  if (coreUnproven.length > 0) {
    auditChecklist.push({
      id: 'unproven-core-skills',
      severity: 'HIGH',
      area: 'SKILLS',
      title: `${coreUnproven.length} CORE skill(s) lack project or experience proof`,
      detail: `Not yet linked in published techStack: ${coreUnproven
        .slice(0, 4)
        .map((s) => s.name)
        .join(', ')}.`,
      fixPath: '/admin/projects',
    });
  }

  if (unlistedTech.length > 0) {
    auditChecklist.push({
      id: 'unlisted-project-tech',
      severity: 'LOW',
      area: 'SKILLS',
      title: `${unlistedTech.length} stack technology(ies) missing from Skills`,
      detail: `Used in published work/projects but absent from your Skill matrix: ${unlistedTech
        .slice(0, 4)
        .map((t) => t.name)
        .join(', ')}.`,
      fixPath: '/admin/skills',
    });
  }

  if (snapshot.experiences.length === 0) {
    auditChecklist.push({
      id: 'no-published-experience',
      severity: 'HIGH',
      area: 'EXPERIENCE',
      title: 'No published work experiences',
      detail: 'Publish at least one role or internship so recruiters see applied career history.',
      fixPath: '/admin/experiences',
    });
  } else if (totalAchievements > 0 && quantifiedAchievementsCount === 0) {
    auditChecklist.push({
      id: 'unquantified-achievements',
      severity: 'MEDIUM',
      area: 'EXPERIENCE',
      title: 'Quantify your work experience achievements',
      detail: 'Add concrete metrics (%, latency ms, scale, users) to strengthen recruiter impact.',
      fixPath: '/admin/experiences',
    });
  }

  if (snapshot.projects.length === 0) {
    auditChecklist.push({
      id: 'no-published-projects',
      severity: 'HIGH',
      area: 'PROJECTS',
      title: 'No published portfolio projects',
      detail: 'Publish real case studies with tech stack, contributions, and demo links.',
      fixPath: '/admin/projects',
    });
  } else {
    const missingTimeline = snapshot.projects.filter((p) => !p.startDate);
    if (missingTimeline.length > 0) {
      auditChecklist.push({
        id: 'projects-missing-timeline',
        severity: 'LOW',
        area: 'PROJECTS',
        title: `${missingTimeline.length} published project(s) missing timeline dates`,
        detail: 'Add start/end dates so project duration renders in the Fact Grid.',
        fixPath: `/admin/projects/${missingTimeline[0]!.id}`,
      });
    }
    const missingLinks = snapshot.projects.filter(
      (p) => !p.liveUrl && !p.repoUrl && !p.videoUrl,
    );
    if (missingLinks.length > 0) {
      auditChecklist.push({
        id: 'projects-missing-proof-links',
        severity: 'MEDIUM',
        area: 'PROJECTS',
        title: `${missingLinks.length} project(s) have no Live URL, Repo, or Video`,
        detail: 'Attach verifiable links or a demo video to boost recruiter confidence.',
        fixPath: `/admin/projects/${missingLinks[0]!.id}`,
      });
    }
  }

  for (const alert of alerts) {
    auditChecklist.push({
      id: `cert-${alert.status.toLowerCase()}-${alert.id}`,
      severity: alert.status === 'EXPIRED' ? 'HIGH' : 'MEDIUM',
      area: 'CREDENTIALS',
      title:
        alert.status === 'EXPIRED'
          ? `Certification expired: ${alert.name}`
          : `Certification expiring soon: ${alert.name}`,
      detail: `Expiry date: ${alert.expiryDate}. Renew or update credential status.`,
      fixPath: '/admin/certifications',
    });
  }

  if (!snapshot.journalProfile) {
    auditChecklist.push({
      id: 'journal-profile-unpublished',
      severity: 'LOW',
      area: 'JOURNAL',
      title: 'Publish your Personal Story & Horizon',
      detail: 'Share your values and career trajectory on /journal for deeper storytelling.',
      fixPath: '/admin/journal',
    });
  }

  if (snapshot.journalPosts.length === 0) {
    auditChecklist.push({
      id: 'no-journal-posts',
      severity: 'MEDIUM',
      area: 'JOURNAL',
      title: 'Publish your first engineering Journal post',
      detail: 'Technical write-ups demonstrate architecture thinking beyond bullet points.',
      fixPath: '/admin/journal',
    });
  } else if (articleCount === 0 && principlePostCount > 0) {
    auditChecklist.push({
      id: 'no-journal-articles',
      severity: 'LOW',
      area: 'JOURNAL',
      title: 'Publish technical Journal articles alongside Principle notes',
      detail:
        'You have published Operating Principle write-ups, but adding deep-dive engineering articles strengthens thought leadership.',
      fixPath: '/admin/journal',
    });
  }

  return {
    schemaVersion: INSIGHTS_SCHEMA_VERSION,
    scoringEngineVersion: INSIGHTS_SCORING_ENGINE_VERSION,
    publishedSnapshotHash,
    computedAt,
    inventory: {
      hasProfile: snapshot.profile !== null,
      skills: snapshot.skills.length,
      coreStack: coreStack.length,
      experiences: snapshot.experiences.length,
      projects: snapshot.projects.length,
      education: snapshot.education.length,
      certifications: snapshot.certifications.length,
      hasJournalProfile: snapshot.journalProfile !== null,
      journalPosts: snapshot.journalPosts.length,
    },
    completenessScore,
    completenessBreakdown: {
      profile: { score: profileScore, maxScore: 15 },
      skills: { score: skillsScore, maxScore: 25 },
      experienceProjects: { score: expProjScore, maxScore: 40 },
      credentials: { score: credentialsScore, maxScore: 8 },
      journal: { score: journalScore, maxScore: 12 },
    },
    skillMatrix: {
      byCategory,
      byProficiency: {
        core: coreTotal,
        proficient: proficientTotal,
        exploring: exploringTotal,
      },
      coreStack,
      provenSkills,
      unprovenSkills,
      unlistedTech,
      evidenceCoveragePercent,
    },
    experienceDepth,
    projectDepth,
    credentialsHealth,
    journalMetrics,
    auditChecklist,
    recentGrowthEvents: extras.recentRevisions,
    careerAiCrossSignals: extras.careerAiCrossSignals,
  };
}
