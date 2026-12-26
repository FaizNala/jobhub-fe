import type { CvDocument } from '@/modules/cv-studio/cv.types';
import type {
  PipelineItem,
  PipelineSortOption,
  PipelineWorkplaceFilter,
} from './pipeline.types';

export interface PipelineCardScore {
  score: number;
  label: 'ATS SCORE' | 'CV FIT';
}

const SYSTEM_NOISE_NOTES = new Set(['saved from daily match deck']);

/**
 * Resolves the single authoritative score shown on a Tracker card so pre-apply
 * cards align with Explore/Match Deck matchMeta and never display a fake 0% wheel.
 */
export function resolvePipelineCardScore(
  item: PipelineItem,
  tailoredCv?: CvDocument | null,
): PipelineCardScore | null {
  if (typeof item.appliedAtsScore === 'number') {
    return { score: item.appliedAtsScore, label: 'ATS SCORE' };
  }
  const tailoredScore = tailoredCv?.lastTailorReport?.atsAfterScore;
  if (typeof tailoredScore === 'number') {
    return { score: tailoredScore, label: 'ATS SCORE' };
  }
  const matchMetaScore = item.job.matchMeta?.score;
  if (typeof matchMetaScore === 'number' && matchMetaScore > 0) {
    return { score: matchMetaScore, label: 'CV FIT' };
  }
  if (typeof item.atsScore === 'number' && item.atsScore > 0) {
    return { score: item.atsScore, label: 'CV FIT' };
  }
  return null;
}

/**
 * Returns the latest meaningful note authored by the user, omitting legacy
 * auto-inserted system notes.
 */
export function getVisiblePipelineNote(notes?: string[]): string | null {
  if (!Array.isArray(notes) || notes.length === 0) return null;
  for (let i = notes.length - 1; i >= 0; i -= 1) {
    const trimmed = (notes[i] ?? '').trim();
    if (!trimmed) continue;
    if (SYSTEM_NOISE_NOTES.has(trimmed.toLowerCase())) continue;
    return trimmed;
  }
  return null;
}

export function filterAndSortPipelineItems(
  items: PipelineItem[],
  options: {
    query: string;
    workplaceFilter: PipelineWorkplaceFilter;
    sortBy: PipelineSortOption;
    tailoredCvByVacancyId: Map<string, CvDocument>;
  },
): PipelineItem[] {
  const normalizedQuery = options.query.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (
      options.workplaceFilter !== 'all' &&
      item.job.workplaceType !== options.workplaceFilter
    ) {
      return false;
    }
    if (!normalizedQuery) return true;
    const haystack = [item.job.title, item.job.company, item.job.location]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  filtered.sort((a, b) => {
    if (options.sortBy === 'score') {
      const aScore =
        resolvePipelineCardScore(
          a,
          options.tailoredCvByVacancyId.get(a.job.id) ?? null,
        )?.score ?? -1;
      const bScore =
        resolvePipelineCardScore(
          b,
          options.tailoredCvByVacancyId.get(b.job.id) ?? null,
        )?.score ?? -1;
      if (bScore !== aScore) return bScore - aScore;
    } else if (options.sortBy === 'interview') {
      const aHas = a.nextInterviewDate ? 1 : 0;
      const bHas = b.nextInterviewDate ? 1 : 0;
      if (bHas !== aHas) return bHas - aHas;
    }
    return b.updatedAt - a.updatedAt;
  });

  return filtered;
}
