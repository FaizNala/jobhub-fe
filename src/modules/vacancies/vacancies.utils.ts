import { CandidateProfile } from '@/modules/cv-studio/cv.types';
import { Job } from './vacancies.types';

const ATS_STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'years', 'year',
  'experience', 'using', 'strong', 'good', 'ability',
  'skills', 'skill', 'dan', 'yang', 'dengan', 'untuk',
  'pengalaman', 'minimal', 'tahun', 'level', 'in', 'of', 'to',
  'on', 'at', 'is', 'are', 'an', 'a', 'or', 'as', 'atau',
  'build', 'building', 'design', 'designing', 'develop', 'developing',
  'work', 'working', 'manage', 'managing', 'maintain', 'maintaining',
  'hands', 'plus', 'proven', 'scalable', 'proficiency', 'proficient',
  'familiar', 'familiarity', 'mampu', 'memiliki', 'menguasai',
  'berpengalaman', 'diutamakan',
]);

const GENERIC_SINGLE_WORD_SKILLS = new Set([
  'design', 'data', 'go', 'c', 'r', 'ai', 'cloud', 'sales',
  'lead', 'manager', 'system', 'product', 'service', 'team',
  'web', 'app', 'api', 'apis', 'sql', 'database', 'testing',
  'security', 'code', 'engineering', 'software', 'backend',
  'frontend', 'fullstack', 'architecture',
]);

const SYNONYM_GROUPS: string[][] = [
  ['go', 'golang'],
  ['k8s', 'kubernetes'],
  ['postgres', 'postgresql'],
  ['js', 'javascript'],
  ['ts', 'typescript'],
  ['reactjs', 'react', 'react.js'],
  ['nodejs', 'node.js', 'node'],
  ['nextjs', 'next.js'],
  ['aws', 'amazon web services'],
  ['gcp', 'google cloud', 'google cloud platform'],
  ['pos', 'point of sale'],
  ['sop', 'standard operating procedure'],
  ['pelayanan pelanggan', 'customer service'],
  ['qa', 'quality assurance'],
  ['llm', 'large language model', 'large language models'],
  ['ml', 'machine learning'],
  ['ai', 'artificial intelligence'],
  ['ci/cd', 'cicd', 'continuous integration'],
  ['microservice', 'microservices'],
];

const SYNONYM_MAP = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  for (const term of group) {
    SYNONYM_MAP.set(term, group);
  }
}

function isTechChar(ch: string): boolean {
  return /[\p{L}\p{N}+#]/u.test(ch);
}

function containsWholePhrase(haystack: string, needle: string): boolean {
  const clean = needle.trim().toLowerCase();
  if (!clean || !haystack) return false;
  let offset = 0;
  while (offset <= haystack.length - clean.length) {
    const idx = haystack.indexOf(clean, offset);
    if (idx < 0) return false;
    const prev = idx > 0 ? haystack[idx - 1] : '';
    const next = idx + clean.length < haystack.length ? haystack[idx + clean.length] : '';
    const shortHyphenBlock = clean.length <= 2 && (prev === '-' || next === '-');
    const beforeOk = !prev || (!isTechChar(prev) && !shortHyphenBlock);
    const afterOk = !next || (!isTechChar(next) && !shortHyphenBlock);
    if (beforeOk && afterOk) return true;
    offset = idx + 1;
  }
  return false;
}

function termVariants(lower: string): string[] {
  const out = [lower];
  const group = SYNONYM_MAP.get(lower);
  if (group) {
    for (const alt of group) {
      if (alt !== lower) out.push(alt);
    }
  }
  return out;
}

function tokenizeAtsWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[\s,.;:|()[\]&"']+/)
    .map(tok => tok.replace(/^[.,-/]+|[.,-/]+$/g, ''))
    .filter(Boolean);
}

function isScrapedHeadingRequirement(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.endsWith(':')) return true;
  const lower = trimmed.toLowerCase();
  const wordCount = lower.split(/\s+/).length;
  const phrases = [
    'you need to have',
    'in order to',
    "what you'll need",
    'what you will need',
    'about the role',
  ];
  if (phrases.some(p => lower.includes(p)) && wordCount <= 14) return true;
  const headings = ['requirements', 'qualifications', 'persyaratan', 'kualifikasi', 'responsibilities'];
  if (headings.some(h => lower.includes(h)) && wordCount <= 4) return true;
  return false;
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
  for (const req of job.requirements ?? []) {
    if (isScrapedHeadingRequirement(req)) continue;
    add(req);
  }
  if (out.length === 0 && job.title.trim()) add(job.title);
  return out;
}

/**
 * Mirrors backend `app/ats.ScoreMatch` without the old +25 floor or TargetRoles inflation.
 */
export function computeJobMatchScore(
  job: Job | undefined,
  profile: CandidateProfile | null | undefined,
): number | undefined {
  if (!job || !profile) return undefined;

  const skills = profile.skills ?? [];
  const hardSkills = profile.hardSkills ?? [];
  const softSkills = profile.softSkills ?? [];
  const headline = (profile.headline ?? '').trim();
  const summary = (profile.summary ?? '').trim();
  const experienceHighlights = (profile.experiences ?? []).flatMap(exp =>
    (exp.highlights ?? []).filter(h => h.trim().length > 0),
  );
  const projectTexts = (profile.projects ?? []).flatMap(p => [
    p.name ?? '',
    p.overview ?? '',
    ...(p.techStack ?? []),
    ...(p.highlights ?? []),
  ]);

  const skillEntries = [...skills, ...hardSkills, ...softSkills]
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);

  if (skillEntries.length === 0 && !headline && !summary && experienceHighlights.length === 0) {
    return undefined;
  }

  const targetTerms = collectTargetTerms(job);
  if (targetTerms.length === 0) {
    return undefined;
  }

  const corpus = [
    headline,
    summary,
    ...skills,
    ...hardSkills,
    ...softSkills,
    ...experienceHighlights,
    ...projectTexts,
  ]
    .join(' | ')
    .toLowerCase();

  const corpusTokens = new Set<string>();
  for (const tok of tokenizeAtsWords(corpus)) {
    corpusTokens.add(tok);
    const group = SYNONYM_MAP.get(tok);
    if (group) {
      for (const alt of group) corpusTokens.add(alt);
    }
  }

  let matchedCount = 0;
  for (const term of targetTerms) {
    const lower = term.toLowerCase();
    if (termVariants(lower).some(v => containsWholePhrase(corpus, v))) {
      matchedCount += 1;
      continue;
    }

    if ((lower.includes(' or ') || lower.includes(' atau ')) && !lower.includes(',')) {
      const parts = lower.replace(/ atau /g, ' or ').split(' or ');
      if (
        parts.some(p => {
          const alt = p.trim();
          if (!alt || ATS_STOP_WORDS.has(alt)) return false;
          return termVariants(alt).some(v => containsWholePhrase(corpus, v));
        })
      ) {
        matchedCount += 1;
        continue;
      }
    }

    const rawWords = lower.split(/[\s,;()&]+/).filter(Boolean);
    const reverseMatched = skillEntries.some(skill =>
      termVariants(skill).some(sv =>
        termVariants(lower).some(tv => {
          if (containsWholePhrase(sv, tv)) return true;
          if (rawWords.length <= 2) {
            const tvWords = tv.split(/\s+/).length;
            const svWords = sv.split(/\s+/).length;
            if (tvWords >= 2 && svWords === 1 && GENERIC_SINGLE_WORD_SKILLS.has(sv)) {
              return false;
            }
            return containsWholePhrase(tv, sv);
          }
          return false;
        }),
      ),
    );
    if (reverseMatched) {
      matchedCount += 1;
      continue;
    }

    if (rawWords.length >= 3) {
      const significant = Array.from(
        new Set(
          tokenizeAtsWords(lower).filter(
            tok => tok.length >= 2 && /\p{L}/u.test(tok) && !ATS_STOP_WORDS.has(tok),
          ),
        ),
      );
      if (significant.length > 0) {
        const hits = significant.filter(tok => corpusTokens.has(tok)).length;
        if (hits * 10 >= significant.length * 6) {
          matchedCount += 1;
        }
      }
    }
  }

  return Math.max(0, Math.min(100, Math.round((matchedCount / targetTerms.length) * 100)));
}

export interface DailyMatchHeroState {
  mode: 'curated' | 'onboarding' | 'ready' | 'quota_reached';
  badgeLabel: string;
  statusPill: string;
  title: string;
  subtitle: string;
  tags: string[];
  ctaLabel: string;
  ctaRoute?: '/setup-profile' | '/agent' | '/explore';
  isLowMatch?: boolean;
}

/**
 * Resolves the adaptive presentation state for Explore's hero banner so new,
 * unseeded, or quota-exhausted accounts get clear actionable guidance.
 */
export function resolveDailyMatchHeroState(
  topJob: Job | undefined,
  profile: CandidateProfile | null | undefined,
  totalCount = 0,
  quotaReached = false,
  topScore?: number,
): DailyMatchHeroState {
  if (topJob) {
    const isLowMatch = typeof topScore === 'number' && topScore < 50;
    return {
      mode: 'curated',
      badgeLabel: isLowMatch ? 'NEXT IN DECK' : "TODAY'S PICK",
      statusPill: `${totalCount} Curated`,
      title: topJob.title || 'Curated Match Queue',
      subtitle: `${topJob.location} (${topJob.workplaceType})`,
      tags: (topJob.tags ?? []).slice(0, 2),
      ctaLabel: 'Review Match Deck',
      isLowMatch,
    };
  }

  if (quotaReached) {
    return {
      mode: 'quota_reached',
      badgeLabel: 'DAILY MATCH',
      statusPill: 'Done for today',
      title: "Today's deck complete",
      subtitle: 'Daily review quota reached · Browse Explore or upgrade for more',
      tags: [],
      ctaLabel: 'Browse All Openings',
      ctaRoute: '/explore',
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

export interface DeckRolePreview {
  summary: string | null;
  requirements: string[];
}

/**
 * Extracts real description and requirement highlights for the Match Deck card
 * without duplicating scraped headings or repeating sentences already shown.
 */
export function extractDeckRolePreview(job: Job): DeckRolePreview {
  const rawDescription = (job.description ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

  const summary = rawDescription || null;
  const summaryHeadLower = rawDescription.slice(0, 260).toLowerCase();
  const seen = new Set<string>();
  const requirements: string[] = [];

  for (const rawReq of job.requirements ?? []) {
    if (requirements.length >= 3) break;
    if (isScrapedHeadingRequirement(rawReq)) continue;
    const cleaned = rawReq.replace(/^[\s•\-*]+/, '').trim();
    if (!cleaned) continue;
    const lower = cleaned.toLowerCase();
    if (seen.has(lower)) continue;
    if (summaryHeadLower && summaryHeadLower.includes(lower)) continue;
    seen.add(lower);
    requirements.push(cleaned);
  }

  return { summary, requirements };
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
