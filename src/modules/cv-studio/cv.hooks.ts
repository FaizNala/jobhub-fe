import { useCallback, useMemo, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiRequestError, extractApiErrorMessage } from '@/services/api/api-client';
import { createIdempotencyKey } from '@/services/api/api-utils';
import { queryKeys } from '@/services/api/query-client';
import { useAuthStore } from '@/modules/auth/auth.store';
import { calculateCvHealth, cvService } from './cv.service';
import type {
  ATSMatchResult,
  CandidateProfile,
  CvAuditDashboard,
  CvAuditExecutionOutcome,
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
      qc.invalidateQueries({ queryKey: queryKeys.cv.documents() });
      qc.invalidateQueries({ queryKey: queryKeys.vacancies.all });
      qc.invalidateQueries({ queryKey: queryKeys.pipeline.all });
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

export function useCvAudits(enabled = true) {
  const query = useQuery({
    queryKey: queryKeys.cv.audits(),
    queryFn: async ({ signal }) => (await cvService.getAudits(signal)).data,
    enabled,
  });

  return {
    audits: query.data?.audits ?? [],
    meta: query.data?.meta ?? null,
    isLoading: query.isPending,
    isRefetching: query.isRefetching,
    error: query.error
      ? extractApiErrorMessage(query.error, 'Unable to load AI audit history')
      : null,
    refresh: query.refetch,
  };
}

export function useRunCvAudit() {
  const qc = useQueryClient();
  const pendingKeyRef = useRef<{ scope: string; key: string } | null>(null);

  const mutation = useMutation({
    mutationFn: async (
      input?: string | { vacancyId?: string; cvDocumentId?: string }
    ): Promise<CvAuditExecutionOutcome> => {
      const vacancyId = typeof input === 'string' ? input : input?.vacancyId;
      const cvDocumentId = typeof input === 'string' ? undefined : input?.cvDocumentId;
      const scope = `${cvDocumentId ?? 'primary'}::${vacancyId ?? '__general__'}`;
      if (!pendingKeyRef.current || pendingKeyRef.current.scope !== scope) {
        pendingKeyRef.current = { scope, key: createIdempotencyKey() };
      }

      const outcome = (
        await cvService.runAudit({
          vacancyId,
          cvDocumentId,
          idempotencyKey: pendingKeyRef.current.key,
        })
      ).data;

      return outcome;
    },
    onSuccess: (outcome) => {
      pendingKeyRef.current = null;

      if (outcome.subscription || outcome.wallet) {
        useAuthStore.setState((prev) => ({
          subscription: outcome.subscription ?? prev.subscription,
          wallet: outcome.wallet ?? prev.wallet,
        }));
      }

      qc.setQueryData<CvAuditDashboard>(queryKeys.cv.audits(), (prev) => {
        if (!prev) return prev;
        const deduped = prev.audits.filter((item) => item.id !== outcome.audit.id);
        return {
          audits: [outcome.audit, ...deduped],
          meta: {
            ...prev.meta,
            availableCredits: outcome.wallet?.availableCredits ?? prev.meta.availableCredits,
          },
        };
      });

      qc.invalidateQueries({ queryKey: queryKeys.cv.audits() });
      qc.invalidateQueries({ queryKey: queryKeys.billing.wallet() });
      qc.invalidateQueries({ queryKey: queryKeys.billing.ledger() });
    },
  });

  const apiErr = mutation.error instanceof ApiRequestError ? mutation.error : null;
  const errData =
    apiErr?.data && typeof apiErr.data === 'object'
      ? (apiErr.data as { required_credits?: number })
      : null;

  const clearAuditRun = useCallback(() => {
    pendingKeyRef.current = null;
    mutation.reset();
  }, [mutation]);

  return {
    latestOutcome: mutation.data ?? null,
    isRunning: mutation.isPending,
    isInsufficientCredits: apiErr?.status === 402,
    isConflictInProgress: apiErr?.status === 409,
    requiredCredits: typeof errData?.required_credits === 'number' ? errData.required_credits : null,
    error: formatAuditRunError(mutation.error),
    runAudit: mutation.mutateAsync,
    clearAuditRun,
  };
}

function formatAuditRunError(err: unknown): string | null {
  if (!err) return null;
  if (err instanceof ApiRequestError) {
    if (err.status === 402) {
      return 'Not enough credits for this review.';
    }
    if (err.status === 404 || err.status === 503) {
      return 'AI review is unavailable right now. Your credits are safe.';
    }
    if (err.status === 409) {
      return 'Review already in progress. Check back shortly.';
    }
    if (err.status >= 500 || err.status === 429) {
      return "Couldn't finish the review right now. No credits were used.";
    }
  }
  const raw = extractApiErrorMessage(err, '');
  if (!raw || /^(not found|api request failed|internal server error|bad gateway)$/i.test(raw.trim())) {
    return "Couldn't finish the review right now. No credits were used.";
  }
  return raw;
}
