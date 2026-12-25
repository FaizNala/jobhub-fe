import { useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { extractApiErrorMessage } from '@/services/api/api-client';
import { createIdempotencyKey } from '@/services/api/api-utils';
import { queryKeys } from '@/services/api/query-client';
import { useAuthStore } from '@/modules/auth/auth.store';
import { cvDocumentsService } from './cv-documents.service';
import type {
  CreateBaseCvDto,
  TailorCvDto,
  UpdateCvDocumentDto,
} from './cv.types';

function invalidateCvEcosystem(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: queryKeys.cv.all });
  qc.invalidateQueries({ queryKey: queryKeys.vacancies.all });
  qc.invalidateQueries({ queryKey: queryKeys.pipeline.all });
}

export function useCvDocuments(enabled = true) {
  const query = useQuery({
    queryKey: queryKeys.cv.documents(),
    queryFn: async ({ signal }) => (await cvDocumentsService.list(signal)).data,
    enabled,
  });

  const data = query.data;
  return {
    documents: data?.documents ?? [],
    entitlements: data?.entitlements ?? {
      effectivePlanSlug: 'free',
      isPro: false,
      maxBaseCvs: 1,
      allowedTemplates: ['classic_ats' as const],
      multiCvMatching: false,
      maxContextTokens: 16000,
    },
    activeBaseCount: data?.activeBaseCount ?? 0,
    activeTailoredCount: data?.activeTailoredCount ?? 0,
    roleCoverage: data?.roleCoverage ?? [],
    effectiveDiscoveryRoles: data?.effectiveDiscoveryRoles ?? [],
    isLoading: query.isPending,
    isRefetching: query.isRefetching,
    error: query.error
      ? extractApiErrorMessage(query.error, 'Unable to load CV library')
      : null,
    refresh: query.refetch,
  };
}

export function useCreateBaseCv() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (dto: CreateBaseCvDto) => (await cvDocumentsService.createBase(dto)).data,
    onSuccess: () => {
      invalidateCvEcosystem(qc);
    },
  });
}

export function useUpdateCvDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, dto }: { id: string; dto: UpdateCvDocumentDto }) =>
      (await cvDocumentsService.update(id, dto)).data,
    onSuccess: () => {
      invalidateCvEcosystem(qc);
    },
  });
}

export function useArchiveCvDocument() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await cvDocumentsService.archive(id);
      return id;
    },
    onSuccess: () => {
      invalidateCvEcosystem(qc);
    },
  });
}

export function useSetPrimaryCv() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => (await cvDocumentsService.setPrimary(id)).data,
    onSuccess: () => {
      invalidateCvEcosystem(qc);
    },
  });
}

export function useTailorCv() {
  const qc = useQueryClient();
  const pendingKeyRef = useRef<{ scope: string; key: string } | null>(null);
  return useMutation({
    mutationFn: async (dto: TailorCvDto) => {
      const scope = `${dto.sourceCvId ?? 'auto'}::${dto.vacancyId}::${dto.auditId ?? ''}`;
      if (!dto.idempotencyKey && (!pendingKeyRef.current || pendingKeyRef.current.scope !== scope)) {
        pendingKeyRef.current = { scope, key: createIdempotencyKey() };
      }
      const key = dto.idempotencyKey ?? pendingKeyRef.current?.key;
      return (await cvDocumentsService.tailor({ ...dto, idempotencyKey: key })).data;
    },
    onSuccess: (outcome) => {
      pendingKeyRef.current = null;
      if (outcome.subscription || outcome.wallet) {
        useAuthStore.setState((prev) => ({
          subscription: outcome.subscription ?? prev.subscription,
          wallet: outcome.wallet ?? prev.wallet,
        }));
      }
      invalidateCvEcosystem(qc);
      qc.invalidateQueries({ queryKey: queryKeys.billing.wallet() });
      qc.invalidateQueries({ queryKey: queryKeys.billing.ledger() });
    },
  });
}

export function useCvSnapshot(snapshotId?: string | null, enabled = true) {
  return useQuery({
    queryKey: queryKeys.cv.snapshot(snapshotId ?? ''),
    queryFn: async ({ signal }) => (await cvDocumentsService.getSnapshot(snapshotId!, signal)).data,
    enabled: Boolean(enabled && snapshotId),
    staleTime: Infinity,
  });
}
