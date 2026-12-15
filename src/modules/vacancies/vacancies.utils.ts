import { CandidateProfile } from '@/modules/cv-studio/cv.types';
import { Job } from './vacancies.types';

/**
 * Computes a deterministic alignment score (0-100) between a candidate profile
 * and a job listing using skill/tag overlap, target role similarity, and work setup.
 * Returns `undefined` when no profile data is available yet.
 */
export function computeJobMatchScore(
  job: Job | undefined,
  profile: CandidateProfile | null | undefined,
): number | undefined {
  if (!job || !profile) return undefined;

  const profileTokens = new Set(
    [
      ...(profile.hardSkills ?? []),
      ...(profile.softSkills ?? []),
      ...(profile.skills ?? []),
      ...(profile.preferences?.targetRoles ?? []),
      profile.headline ?? '',
    ]
      .flatMap(entry => entry.toLowerCase().split(/[\s,/·()+-]+/))
      .map(token => token.trim())
      .filter(token => token.length >= 2),
  );

  if (profileTokens.size === 0) return undefined;

  const jobKeywords = Array.from(
    new Set(
      [
        job.title,
        ...(job.tags ?? []),
        ...(job.requirements ?? []),
      ]
        .flatMap(entry => entry.toLowerCase().split(/[\s,/·()+-]+/))
        .map(token => token.trim())
        .filter(token => token.length >= 2),
    ),
  );

  const matchedCount = jobKeywords.filter(kw => profileTokens.has(kw)).length;
  const keywordRatio =
    jobKeywords.length > 0 ? Math.min(1, matchedCount / Math.min(jobKeywords.length, 6)) : 0;

  const preferredModels = profile.preferences?.workModels ?? [];
  const workplaceMatches =
    preferredModels.length === 0 || preferredModels.includes(job.workplaceType);

  const locationAdjustment = computeLocationAlignmentBonus(job, profile);
  const baseScore = Math.round(
    42 + keywordRatio * 36 + (workplaceMatches ? 11 : 0) + locationAdjustment,
  );
  return Math.max(0, Math.min(99, baseScore));
}

function computeLocationAlignmentBonus(job: Job, profile: CandidateProfile): number {
  const preferredLocs = [
    ...(profile.preferences?.targetLocations ?? []),
    profile.location ?? '',
  ]
    .map(item => item.trim().toLowerCase())
    .filter(Boolean);

  if (preferredLocs.length === 0) return 6;

  const isFlexiblePref = preferredLocs.some(
    loc =>
      loc.includes('flexible') ||
      loc.includes('worldwide') ||
      loc.includes('anywhere') ||
      loc.includes('global'),
  );

  const jobLoc = `${job.location} ${job.countryCode ?? ''}`.toLowerCase();
  const jobIsWorldwideRemote =
    job.workplaceType === 'Remote' &&
    (!job.countryCode || jobLoc.includes('worldwide') || jobLoc.includes('anywhere') || jobLoc.includes('global'));

  if (jobIsWorldwideRemote) return 8;
  if (isFlexiblePref) return job.workplaceType === 'Remote' ? 8 : 2;

  const directMatch = preferredLocs.some(pref => {
    const tokens = pref.split(/[\s,/()-]+/).filter(tok => tok.length >= 2);
    return tokens.some(tok => jobLoc.includes(tok));
  });
  if (directMatch) return 10;

  return job.workplaceType === 'On-Site' ? -12 : -4;
}

export interface DailyMatchHeroState {
  mode: 'curated' | 'onboarding' | 'ready';
  badgeLabel: string;
  statusPill: string;
  title: string;
  subtitle: string;
  tags: string[];
  ctaLabel: string;
  ctaRoute?: '/setup-profile' | '/agent';
}

/**
 * Resolves the adaptive presentation state for Explore's hero banner so new or
 * unseeded accounts receive actionable onboarding/discovery guidance rather than a dead empty card.
 */
export function resolveDailyMatchHeroState(
  topJob: Job | undefined,
  profile: CandidateProfile | null | undefined,
  totalCount = 0,
): DailyMatchHeroState {
  if (topJob) {
    return {
      mode: 'curated',
      badgeLabel: "TODAY'S PICK",
      statusPill: `${totalCount} Curated`,
      title: topJob.title || 'Curated Match Queue',
      subtitle: `${topJob.location} (${topJob.workplaceType})`,
      tags: (topJob.tags ?? []).slice(0, 2),
      ctaLabel: 'Review Match Deck',
    };
  }

  const targetRoles = (profile?.preferences?.targetRoles ?? [])
    .map(item => item.trim())
    .filter(Boolean);
  const headline = profile?.headline?.trim() ?? '';
  const hasTargets = targetRoles.length > 0 || headline.length > 0;

  if (!hasTargets) {
    return {
      mode: 'onboarding',
      badgeLabel: 'DAILY MATCH',
      statusPill: '',
      title: 'Tailor daily matches',
      subtitle: 'Pick target roles and work setup',
      tags: [],
      ctaLabel: 'Set Target Roles',
      ctaRoute: '/setup-profile',
    };
  }

  const focusRole = targetRoles[0] || headline;

  return {
    mode: 'ready',
    badgeLabel: 'DAILY MATCH',
    statusPill: '',
    title: `Find ${focusRole} roles`,
    subtitle: 'Target saved · Ready to search',
    tags: [],
    ctaLabel: 'Start Job Hunt',
    ctaRoute: '/agent',
  };
}

export function buildJobMatchScoreMap(
  jobs: Job[],
  profile: CandidateProfile | null | undefined,
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const job of jobs) {
    const score = computeJobMatchScore(job, profile);
    if (typeof score === 'number') {
      result[job.id] = score;
    }
  }
  return result;
}
