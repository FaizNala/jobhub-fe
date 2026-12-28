import { useQuery } from '@tanstack/react-query';
import { vacanciesService } from './vacancies.service';
import { Job } from './vacancies.types';

const TEASER_MAX_CHARS = 280;

export function isJobMissingOrTeaserDetails(job: Job | null | undefined): boolean {
  if (!job) return false;
  const descLen = job.description?.trim().length ?? 0;
  const reqCount = job.requirements?.length ?? 0;
  return descLen === 0 || (descLen < TEASER_MAX_CHARS && reqCount === 0);
}

/**
 * Refreshes unhydrated or short-teaser job details from GET /api/v1/vacancies/:id
 * while preserving client-side matchMeta returned by list/deck endpoints.
 */
export function useVacancyDetailsRefresh(
  job: Job | null | undefined,
  enabled = true
): { job: Job | null | undefined; isLoadingDetails: boolean } {
  const needsRefresh = isJobMissingOrTeaserDetails(job);
  const query = useQuery({
    queryKey: ['vacancies', 'detail', job?.id ?? ''],
    queryFn: async () => {
      const res = await vacanciesService.getById(job!.id);
      return res.data;
    },
    enabled: Boolean(enabled && job?.id && needsRefresh),
    staleTime: 0,
  });

  const mergedJob =
    enabled && needsRefresh && query.data
      ? {
          ...query.data,
          matchMeta: job?.matchMeta ?? query.data.matchMeta,
        }
      : job;

  return {
    job: mergedJob,
    isLoadingDetails: Boolean(enabled && needsRefresh && query.isFetching),
  };
}
