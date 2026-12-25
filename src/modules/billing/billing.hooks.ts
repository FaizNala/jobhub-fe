import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { extractApiErrorMessage } from '@/services/api/api-client';
import { queryKeys } from '@/services/api/query-client';
import { useAuthStore } from '@/modules/auth/auth.store';
import { billingService } from './billing.service';
import type { CreateCheckoutDto } from './billing.types';

export function useBillingPlans() {
  const query = useQuery({
    queryKey: queryKeys.billing.plans(),
    queryFn: async ({ signal }) => (await billingService.getPlans(signal)).data,
  });

  return {
    plans: query.data ?? [],
    isLoading: query.isPending,
    error: query.error ? extractApiErrorMessage(query.error, 'Unable to load plans') : null,
    refresh: query.refetch,
  };
}

export function useTopupPackages() {
  const query = useQuery({
    queryKey: queryKeys.billing.packages(),
    queryFn: async ({ signal }) => (await billingService.getPackages(signal)).data,
  });

  return {
    packages: query.data ?? [],
    isLoading: query.isPending,
    error: query.error
      ? extractApiErrorMessage(query.error, 'Unable to load top-up packages')
      : null,
    refresh: query.refetch,
  };
}

export function useWallet() {
  const query = useQuery({
    queryKey: queryKeys.billing.wallet(),
    queryFn: async ({ signal }) => (await billingService.getWallet(signal)).data,
  });

  useEffect(() => {
    if (!query.data) return;
    useAuthStore.setState((prev) => ({
      subscription: query.data.subscription ?? prev.subscription,
      wallet: query.data.wallet ?? prev.wallet,
    }));
  }, [query.data]);

  return {
    subscription: query.data?.subscription ?? null,
    wallet: query.data?.wallet ?? null,
    isLoading: query.isPending,
    isRefetching: query.isRefetching,
    error: query.error ? extractApiErrorMessage(query.error, 'Unable to load wallet') : null,
    refresh: query.refetch,
  };
}

export function useBillingLedger(limit = 50) {
  const query = useQuery({
    queryKey: queryKeys.billing.ledger(),
    queryFn: async ({ signal }) => (await billingService.getLedger(limit, signal)).data,
  });

  return {
    entries: query.data ?? [],
    isLoading: query.isPending,
    error: query.error
      ? extractApiErrorMessage(query.error, 'Unable to load ledger activity')
      : null,
    refresh: query.refetch,
  };
}

export function useCheckout() {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (dto: CreateCheckoutDto) => (await billingService.createCheckout(dto)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.billing.wallet() });
      qc.invalidateQueries({ queryKey: queryKeys.billing.ledger() });
      qc.invalidateQueries({ queryKey: queryKeys.cv.documents() });
      qc.invalidateQueries({ queryKey: queryKeys.cv.audits() });
      qc.invalidateQueries({ queryKey: queryKeys.vacancies.all });
    },
  });

  return {
    transaction: mutation.data ?? null,
    isPending: mutation.isPending,
    error: mutation.error
      ? extractApiErrorMessage(mutation.error, 'Unable to initiate checkout')
      : null,
    createCheckout: mutation.mutateAsync,
    reset: mutation.reset,
  };
}
