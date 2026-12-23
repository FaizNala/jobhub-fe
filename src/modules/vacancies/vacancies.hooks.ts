import { useCallback, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useShallow } from 'zustand/react/shallow';
import { extractApiErrorMessage } from '@/services/api/api-client';
import { queryKeys } from '@/services/api/query-client';
import { vacanciesService } from './vacancies.service';
import { useVacanciesStore } from './vacancies.store';
import type { CreateJobDto, GetJobsQuery, Job, JobCategory, UpdateJobDto } from './vacancies.types';

export function useJobs(
  initialCategory: JobCategory = 'all',
  options?: { ignoreFilters?: boolean; enabled?: boolean; cvDocumentId?: string }
) {
  const qc = useQueryClient();
  const filters = useVacanciesStore(
    useShallow((s) => ({
      selectedCategory: s.selectedCategory,
      searchQuery: s.searchQuery,
      activeJob: s.activeJob,
      setSelectedCategory: s.setSelectedCategory,
      setSearchQuery: s.setSearchQuery,
      setActiveJob: s.setActiveJob,
    }))
  );

  useEffect(() => {
    if (
      !options?.ignoreFilters &&
      initialCategory !== 'all' &&
      useVacanciesStore.getState().selectedCategory !== initialCategory
    ) {
      useVacanciesStore.getState().setSelectedCategory(initialCategory);
    }
  }, [initialCategory, options?.ignoreFilters]);

  const effectiveCategory: JobCategory = options?.ignoreFilters
    ? initialCategory
    : filters.selectedCategory;
  const effectiveSearch: string = options?.ignoreFilters ? '' : filters.searchQuery;

  const effectiveCvId = options?.cvDocumentId;

  const query = useQuery({
    queryKey: queryKeys.vacancies.list(effectiveCategory, effectiveSearch, effectiveCvId),
    enabled: options?.enabled ?? true,
    queryFn: async ({ signal }) =>
      (
        await vacanciesService.getAll(
          {
            category: effectiveCategory,
            search: effectiveSearch,
            cvDocumentId: effectiveCvId,
          },
          signal
        )
      ).data,
  });

  const createMutation = useMutation({
    mutationFn: async (dto: CreateJobDto) => (await vacanciesService.create(dto)).data,
    onSuccess: (created) => {
      qc.setQueryData<Job[]>(
        queryKeys.vacancies.list(filters.selectedCategory, filters.searchQuery),
        (prev) => (prev ? [created, ...prev] : [created])
      );
      qc.invalidateQueries({ queryKey: queryKeys.vacancies.all });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, dto }: { id: string; dto: UpdateJobDto }) =>
      (await vacanciesService.update(id, dto)).data,
    onSuccess: (updated) => {
      if (filters.activeJob?.id === updated.id) {
        filters.setActiveJob(updated);
      }
      qc.invalidateQueries({ queryKey: queryKeys.vacancies.all });
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (id: string) => {
      await vacanciesService.delete(id);
      return id;
    },
    onSuccess: (id) => {
      if (filters.activeJob?.id === id) {
        filters.setActiveJob(null);
      }
      qc.invalidateQueries({ queryKey: queryKeys.vacancies.all });
    },
  });

  const getAll = useCallback(
    async (params?: GetJobsQuery) => {
      const store = useVacanciesStore.getState();
      const nextCategory = params?.category ?? store.selectedCategory;
      const nextSearch = params?.search ?? store.searchQuery;
      if (params?.category !== undefined) store.setSelectedCategory(nextCategory);
      if (params?.search !== undefined) store.setSearchQuery(nextSearch);
      await qc.fetchQuery({
        queryKey: queryKeys.vacancies.list(nextCategory, nextSearch),
        queryFn: async ({ signal }) =>
          (
            await vacanciesService.getAll(
              { category: nextCategory, search: nextSearch, ...params },
              signal
            )
          ).data,
      });
    },
    [qc]
  );

  const getById = useCallback(async (id: string): Promise<Job | null> => {
    try {
      const res = await vacanciesService.getById(id);
      useVacanciesStore.getState().setActiveJob(res.data);
      return res.data;
    } catch {
      return null;
    }
  }, []);

  const { refetch } = query;
  const refresh = useCallback(() => refetch(), [refetch]);
  const data = query.data ?? [];
  const activeError = query.error ?? createMutation.error ?? updateMutation.error ?? removeMutation.error;

  return {
    data,
    jobs: data,
    selectedCategory: filters.selectedCategory,
    searchQuery: filters.searchQuery,
    activeJob: filters.activeJob,
    isLoading:
      query.isPending ||
      query.isRefetching ||
      createMutation.isPending ||
      updateMutation.isPending ||
      removeMutation.isPending,
    error: activeError ? extractApiErrorMessage(activeError, 'Failed to load jobs') : null,
    getAll,
    getById,
    create: createMutation.mutateAsync,
    update: (id: string, dto: UpdateJobDto) => updateMutation.mutateAsync({ id, dto }),
    remove: removeMutation.mutateAsync,
    setSelectedCategory: filters.setSelectedCategory,
    setSearchQuery: filters.setSearchQuery,
    setActiveJob: filters.setActiveJob,
    refresh,
  };
}

export function useDailyMatchDeck(cvDocumentId?: string, enabled = true) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.vacancies.dailyDeck(cvDocumentId),
    enabled,
    queryFn: async ({ signal }) =>
      (await vacanciesService.getDailyDeck({ cvDocumentId }, signal)).data,
  });

  const recordDeckAction = useCallback(
    async (vacancyId: string, action: 'pass' | 'save') => {
      const res = await vacanciesService.recordDeckAction(vacancyId, action);
      void qc.invalidateQueries({ queryKey: queryKeys.vacancies.dailyDeck(cvDocumentId) });
      return res.data.quota;
    },
    [cvDocumentId, qc]
  );

  const undoDeckAction = useCallback(
    async (vacancyId: string) => {
      const res = await vacanciesService.undoDeckAction(vacancyId);
      void qc.invalidateQueries({ queryKey: queryKeys.vacancies.dailyDeck(cvDocumentId) });
      return res.data.quota;
    },
    [cvDocumentId, qc]
  );

  return {
    items: query.data?.items ?? [],
    activeCvs: query.data?.activeCvs ?? [],
    multiCvEnabled: query.data?.multiCvEnabled ?? false,
    quota: query.data?.quota,
    isLoading: query.isPending,
    isFetching: query.isFetching,
    dataUpdatedAt: query.dataUpdatedAt,
    refresh: query.refetch,
    recordDeckAction,
    undoDeckAction,
  };
}
