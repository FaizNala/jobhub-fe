import { useCallback, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { extractApiErrorMessage } from '@/services/api/api-client';
import { queryKeys } from '@/services/api/query-client';
import { calculateCvHealth, cvService } from './cv.service';
import type {
  ATSMatchResult,
  CandidateProfile,
  CvHealthMetrics,
  UpdateProfileDto,
} from './cv.types';

export function useCvHealth(profile: CandidateProfile | null): CvHealthMetrics | null {
  return useMemo(() => {
    if (!profile) return null;
    return calculateCvHealth(profile);
  }, [profile]);
}

export function useCandidateProfile() {
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: queryKeys.cv.profile(),
    queryFn: async ({ signal }) => (await cvService.getProfile(signal)).data,
  });

  const updateMutation = useMutation({
    mutationFn: async (dto: UpdateProfileDto) => (await cvService.updateProfile(dto)).data,
    onSuccess: (updated) => {
      qc.setQueryData(queryKeys.cv.profile(), updated);
    },
  });

  const getProfile = useCallback(async (): Promise<CandidateProfile | null> => {
    try {
      return await qc.fetchQuery({
        queryKey: queryKeys.cv.profile(),
        queryFn: async ({ signal }) => (await cvService.getProfile(signal)).data,
        staleTime: 0,
      });
    } catch {
      return null;
    }
  }, [qc]);

  const activeError = query.error ?? updateMutation.error;

  return {
    profile: query.data ?? null,
    isLoading: query.isPending || query.isRefetching || updateMutation.isPending,
    error: activeError ? extractApiErrorMessage(activeError, 'Failed to load profile') : null,
    getProfile,
    updateProfile: updateMutation.mutateAsync,
    refresh: getProfile,
  };
}

export function useATSMatcher() {
  const { data, isPending, error, mutateAsync, reset } = useMutation({
    mutationFn: async (jobId: string) => (await cvService.calculateATS({ jobId })).data,
  });

  const calculateATS = useCallback(
    async (jobId: string): Promise<ATSMatchResult | null> => {
      try {
        return await mutateAsync(jobId);
      } catch {
        return null;
      }
    },
    [mutateAsync]
  );

  return {
    atsResult: data ?? null,
    isCalculating: isPending,
    error: error
      ? extractApiErrorMessage(error, 'Failed to calculate ATS score')
      : null,
    calculateATS,
    clearResult: reset,
  };
}
