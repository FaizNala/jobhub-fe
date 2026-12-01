import { CandidateProfile } from '@/modules/cv-studio/cv.types';
import { Job } from './jobs.types';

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

  const baseScore = Math.round(45 + keywordRatio * 40 + (workplaceMatches ? 12 : 0));
  return Math.max(0, Math.min(99, baseScore));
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
