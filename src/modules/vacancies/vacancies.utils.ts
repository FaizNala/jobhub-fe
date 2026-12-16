import { CandidateProfile } from '@/modules/cv-studio/cv.types';
import { Job } from './vacancies.types';

const ATS_STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'years', 'year',
  'experience', 'using', 'strong', 'good', 'ability',
  'skills', 'skill', 'dan', 'yang', 'dengan', 'untuk',
  'pengalaman', 'minimal', 'tahun', 'senior', 'junior',
  'mid', 'level', 'lead', 'staff', 'in', 'of', 'to',
]);

function tokenizeAtsWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[\s,.;:/|()[\]&-]+/)
    .filter(Boolean);
}

function collectTargetTerms(job: Job): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (raw?: string) => {
    const trimmed = (raw ?? '').trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(trimmed);
  };

  for (const tag of job.tags ?? []) add(tag);
  for (const req of job.requirements ?? []) add(req);
  if (out.length === 0 && job.title.trim()) add(job.title);
  return out;
}

/**
 * Mirrors backend `app/ats.ScoreMatch` so Home/Match Deck % stays consistent with Tracker CV Match.
 */
export function computeJobMatchScore(
  job: Job | undefined,
  profile: CandidateProfile | null | undefined,
): number | undefined {
  if (!job || !profile) return undefined;

  const skills = profile.skills ?? [];
  const hardSkills = profile.hardSkills ?? [];
  const softSkills = profile.softSkills ?? [];
  const targetRoles = profile.preferences?.targetRoles ?? [];
  const headline = (profile.headline ?? '').trim();
  const summary = (profile.summary ?? '').trim();
  const experienceHighlights = (profile.experiences ?? []).flatMap(exp =>
    (exp.highlights ?? []).filter(h => h.trim().length > 0),
  );

  const skillEntries = [...skills, ...hardSkills, ...softSkills, ...targetRoles]
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);

  if (skillEntries.length === 0 && !headline && !summary && experienceHighlights.length === 0) {
    return undefined;
  }

  const targetTerms = collectTargetTerms(job);
  if (targetTerms.length === 0) {
    return skills.length + hardSkills.length > 0 ? 75 : 50;
  }

  const corpus = [
    headline,
    summary,
    ...skills,
    ...hardSkills,
    ...softSkills,
    ...targetRoles,
    ...experienceHighlights,
  ]
    .join(' | ')
    .toLowerCase();

  const skillTokenSets = skillEntries.map(entry =>
    tokenizeAtsWords(entry).filter(tok => tok.length >= 2 && !ATS_STOP_WORDS.has(tok)),
  );

  let matchedCount = 0;
  for (const term of targetTerms) {
    const lower = term.toLowerCase();
    if (corpus.includes(lower)) {
      matchedCount += 1;
      continue;
    }
    if (skillEntries.some(s => s.includes(lower) || lower.includes(s))) {
      matchedCount += 1;
      continue;
    }
    const termWords = tokenizeAtsWords(lower);
    if (
      termWords.length >= 3 &&
      skillTokenSets.some(tokens => tokens.some(tok => termWords.includes(tok)))
    ) {
      matchedCount += 1;
    }
  }

  const base = Math.round((matchedCount / targetTerms.length) * 75);
  const profileBonus =
    (headline ? 5 : 0) +
    (summary.length >= 80 ? 10 : 0) +
    (experienceHighlights.length > 0 ? 10 : 0);

  return Math.max(0, Math.min(100, base + profileBonus));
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
