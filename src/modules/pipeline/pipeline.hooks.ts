import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useShallow } from 'zustand/react/shallow';
import { extractApiErrorMessage } from '@/services/api/api-client';
import { createIdempotencyKey } from '@/services/api/api-utils';
import { queryKeys } from '@/services/api/query-client';
import { useAuthStore } from '@/modules/auth/auth.store';
import { pipelineService } from './pipeline.service';
import { usePipelineStore } from './pipeline.store';
import type {
  CreatePipelineItemDto,
  GeneratePipelineDraftDto,
  GetPipelineQuery,
  PipelineEmailDraft,
  PipelineItem,
  PipelineStage,
} from './pipeline.types';

function mergeUpdatedItem(prev: PipelineItem[], updated: PipelineItem): PipelineItem[] {
  const existing = prev.find((item) => item.id === updated.id);
  const resolvedItem =
    existing && updated.job.company === 'Unknown' ? { ...updated, job: existing.job } : updated;

  if (!existing) {
    return [resolvedItem, ...prev];
  }
  return prev.map((item) => (item.id === updated.id ? resolvedItem : item));
}

export function usePipeline(initialStage: PipelineStage | 'all' = 'all') {
  const qc = useQueryClient();
  const { selectedStage, setSelectedStage } = usePipelineStore(
    useShallow((s) => ({
      selectedStage: s.selectedStage,
      setSelectedStage: s.setSelectedStage,
    }))
  );

  useEffect(() => {
    if (initialStage !== 'all' && usePipelineStore.getState().selectedStage !== initialStage) {
      usePipelineStore.getState().setSelectedStage(initialStage);
    }
  }, [initialStage]);

  const query = useQuery({
    queryKey: queryKeys.pipeline.all,
    queryFn: async ({ signal }) => (await pipelineService.getAll(undefined, signal)).data,
  });

  const createMutation = useMutation({
    mutationFn: async (dto: CreatePipelineItemDto) => (await pipelineService.create(dto)).data,
    onSuccess: (created) => {
      qc.setQueryData<PipelineItem[]>(queryKeys.pipeline.all, (prev) =>
        mergeUpdatedItem(prev ?? [], created)
      );
      qc.invalidateQueries({ queryKey: queryKeys.pipeline.all });
      qc.invalidateQueries({ queryKey: ['vacancies', 'daily-deck'] });
    },
  });

  const updateStageMutation = useMutation({
    mutationFn: async ({
      id,
      stage,
      cvDocumentId,
    }: {
      id: string;
      stage: PipelineStage;
      cvDocumentId?: string;
    }) => (await pipelineService.updateStage(id, stage, cvDocumentId)).data,
    onSuccess: (updated) => {
      qc.setQueryData<PipelineItem[]>(queryKeys.pipeline.all, (prev) =>
        mergeUpdatedItem(prev ?? [], updated)
      );
      qc.invalidateQueries({ queryKey: queryKeys.pipeline.all });
    },
  });

  const addNoteMutation = useMutation({
    mutationFn: async ({ id, note }: { id: string; note: string }) =>
      (await pipelineService.addNote(id, note)).data,
    onSuccess: (updated) => {
      qc.setQueryData<PipelineItem[]>(queryKeys.pipeline.all, (prev) =>
        mergeUpdatedItem(prev ?? [], updated)
      );
      qc.invalidateQueries({ queryKey: queryKeys.pipeline.all });
    },
  });

  const updateDraftMutation = useMutation({
    mutationFn: async ({ id, draft }: { id: string; draft: PipelineEmailDraft }) =>
      (await pipelineService.updateDraft(id, draft)).data,
    onSuccess: (updated) => {
      qc.setQueryData<PipelineItem[]>(queryKeys.pipeline.all, (prev) =>
        mergeUpdatedItem(prev ?? [], updated)
      );
      qc.invalidateQueries({ queryKey: queryKeys.pipeline.all });
    },
  });

  const saveProgressMutation = useMutation({
    mutationFn: async ({
      id,
      nextStage,
      currentStage,
      note,
      emailDraft,
      cvDocumentId,
    }: {
      id: string;
      nextStage: PipelineStage;
      currentStage: PipelineStage;
      note?: string;
      emailDraft?: PipelineEmailDraft;
      cvDocumentId?: string;
    }) => {
      let latest: PipelineItem | null = null;
      if (nextStage !== currentStage || cvDocumentId) {
        latest = (await pipelineService.updateStage(id, nextStage, cvDocumentId)).data;
      }
      const trimmedNote = note?.trim();
      if (trimmedNote) {
        latest = (await pipelineService.addNote(id, trimmedNote)).data;
      }
      if (emailDraft !== undefined) {
        latest = (await pipelineService.updateDraft(id, emailDraft)).data;
      }
      return latest;
    },
    onSuccess: (updated) => {
      if (!updated) return;
      qc.setQueryData<PipelineItem[]>(queryKeys.pipeline.all, (prev) =>
        mergeUpdatedItem(prev ?? [], updated)
      );
      qc.invalidateQueries({ queryKey: queryKeys.pipeline.all });
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (id: string) => {
      await pipelineService.delete(id);
      return id;
    },
    onSuccess: (id) => {
      qc.setQueryData<PipelineItem[]>(queryKeys.pipeline.all, (prev) =>
        (prev ?? []).filter((item) => item.id !== id)
      );
      qc.invalidateQueries({ queryKey: queryKeys.pipeline.all });
      qc.invalidateQueries({ queryKey: ['vacancies', 'daily-deck'] });
    },
  });

  const getAll = useCallback(
    async (_params?: GetPipelineQuery, _options?: { silent?: boolean }): Promise<PipelineItem[]> => {
      try {
        return await qc.fetchQuery({
          queryKey: queryKeys.pipeline.all,
          queryFn: async ({ signal }) => (await pipelineService.getAll(undefined, signal)).data,
          staleTime: 0,
        });
      } catch {
        return [];
      }
    },
    [qc]
  );

  const getById = useCallback(async (id: string): Promise<PipelineItem | null> => {
    try {
      return (await pipelineService.getById(id)).data;
    } catch {
      return null;
    }
  }, []);

  const items = useMemo(() => query.data ?? [], [query.data]);

  const filteredItems = useMemo(() => {
    if (selectedStage === 'all') return items;
    return items.filter((item) => item.stage === selectedStage);
  }, [items, selectedStage]);

  const countsByStage = useMemo(() => {
    const counts: Record<string, number> = {
      all: items.length,
      scouted: 0,
      shortlisted: 0,
      applied: 0,
      interviewing: 0,
      offered: 0,
      rejected: 0,
    };
    for (const item of items) {
      if (counts[item.stage] !== undefined) {
        counts[item.stage] += 1;
      }
    }
    return counts;
  }, [items]);

  const refresh = useCallback(() => getAll({ stage: selectedStage }), [getAll, selectedStage]);
  const activeError =
    query.error ??
    createMutation.error ??
    updateStageMutation.error ??
    addNoteMutation.error ??
    updateDraftMutation.error ??
    saveProgressMutation.error ??
    removeMutation.error;

  return {
    items: filteredItems,
    allItems: items,
    selectedStage,
    isLoading: query.isPending || query.isRefetching || createMutation.isPending,
    error: activeError ? extractApiErrorMessage(activeError, 'Failed to fetch pipeline from gateway') : null,
    countsByStage,
    getAll,
    getById,
    create: createMutation.mutateAsync,
    updateStage: (id: string, stage: PipelineStage, cvDocumentId?: string) =>
      updateStageMutation.mutateAsync({ id, stage, cvDocumentId }),
    addNote: (id: string, note: string) => addNoteMutation.mutateAsync({ id, note }),
    updateDraft: (id: string, draft: PipelineEmailDraft) => updateDraftMutation.mutateAsync({ id, draft }),
    saveProgress: (
      id: string,
      currentStage: PipelineStage,
      nextStage: PipelineStage,
      note?: string,
      emailDraft?: PipelineEmailDraft,
      cvDocumentId?: string,
    ) => saveProgressMutation.mutateAsync({ id, currentStage, nextStage, note, emailDraft, cvDocumentId }),
    remove: removeMutation.mutateAsync,
    setSelectedStage,
    refresh,
  };
}

export function useGeneratePipelineDraft() {
  const qc = useQueryClient();
  const pendingKeyRef = useRef<{ scope: string; key: string } | null>(null);
  return useMutation({
    mutationFn: async ({ id, dto }: { id: string; dto?: GeneratePipelineDraftDto }) => {
      const scope = `${id}::${dto?.cvDocumentId ?? 'auto'}`;
      if (!dto?.idempotencyKey && (!pendingKeyRef.current || pendingKeyRef.current.scope !== scope)) {
        pendingKeyRef.current = { scope, key: createIdempotencyKey() };
      }
      const key = dto?.idempotencyKey ?? pendingKeyRef.current?.key;
      return (await pipelineService.generateDraft(id, { ...dto, idempotencyKey: key })).data;
    },
    onSuccess: (outcome) => {
      pendingKeyRef.current = null;
      if (outcome.subscription || outcome.wallet) {
        useAuthStore.setState((prev) => ({
          subscription: outcome.subscription ?? prev.subscription,
          wallet: outcome.wallet ?? prev.wallet,
        }));
      }
      qc.setQueryData<PipelineItem[]>(queryKeys.pipeline.all, (prev) =>
        mergeUpdatedItem(prev ?? [], outcome.item)
      );
      qc.invalidateQueries({ queryKey: queryKeys.pipeline.all });
      qc.invalidateQueries({ queryKey: queryKeys.billing.wallet() });
      qc.invalidateQueries({ queryKey: queryKeys.billing.ledger() });
    },
  });
}
