import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiRequestError, isAbortError } from '@/services/api/api-client';
import { createIdempotencyKey } from '@/services/api/api-utils';
import { queryClient, queryKeys } from '@/services/api/query-client';
import { useAuthStore } from '@/modules/auth/auth.store';
import {
  extractCvTailoredUpdatesFromSteps,
  extractCvUpdateFromSteps,
  extractPipelineUpdatesFromSteps,
  formatHunterErrorMessage,
  getLatestSuggestedPrompts,
  isTrivialPlanOnlySteps,
  resolveRefreshedActiveSessionId,
} from './hunter.mapper';
import { hunterService } from './hunter.service';
import {
  CreateSessionDto,
  HunterAttachment,
  HunterFocusContext,
  HunterMessage,
  HunterSession,
} from './hunter.types';

export function useHunterChat(options?: { deferInitialLoad?: boolean }) {
  const deferInitialLoadRef = useRef(Boolean(options?.deferInitialLoad));
  const [sessions, setSessions] = useState<HunterSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [draftSession, setDraftSession] = useState<{
    title: string;
    focusContext: HunterFocusContext | null;
  } | null>(() =>
    options?.deferInitialLoad ? null : { title: 'New chat', focusContext: null },
  );
  const [messages, setMessages] = useState<HunterMessage[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(
    Boolean(options?.deferInitialLoad),
  );
  const [isLoadingMessages, setIsLoadingMessages] = useState<boolean>(false);
  const [isHunting, setIsHunting] = useState<boolean>(false);
  const [isInsufficientCredits, setIsInsufficientCredits] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [lastFailedAttachment, setLastFailedAttachment] = useState<HunterAttachment | null>(null);
  const [lastFailedFocus, setLastFailedFocus] = useState<HunterFocusContext | null>(null);

  const activeSessionIdRef = useRef(activeSessionId);
  useEffect(() => {
    activeSessionIdRef.current = activeSessionId;
  }, [activeSessionId]);

  const draftSessionRef = useRef(draftSession);
  useEffect(() => {
    draftSessionRef.current = draftSession;
  }, [draftSession]);

  const latestMessageReqRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const pendingKeyRef = useRef<{ sessionId: string; prompt: string; key: string } | null>(null);

  const refreshSessions = useCallback(async (preferredId?: string): Promise<HunterSession[]> => {
    try {
      const res = await hunterService.getSessions();
      setSessions(res.data);
      const fallbackId = resolveRefreshedActiveSessionId({
        sessions: res.data,
        preferredId,
        activeSessionId: activeSessionIdRef.current,
        hasDraftSession: Boolean(draftSessionRef.current),
      });
      if (fallbackId) {
        activeSessionIdRef.current = fallbackId;
        setActiveSessionId(fallbackId);
      }
      return res.data;
    } catch (err) {
      setError(formatHunterErrorMessage(err, 'Unable to load conversation sessions.'));
      return [];
    }
  }, []);

  const loadSessionMessages = useCallback(async (sessionId: string) => {
    if (!sessionId) return;
    const reqId = ++latestMessageReqRef.current;
    setIsLoadingMessages(true);
    try {
      const res = await hunterService.getSessionMessages(sessionId);
      if (reqId === latestMessageReqRef.current) {
        setMessages(res.data);
      }
    } catch (err) {
      if (reqId === latestMessageReqRef.current) {
        setError(formatHunterErrorMessage(err, 'Unable to load conversation messages.'));
      }
    } finally {
      if (reqId === latestMessageReqRef.current) {
        setIsLoadingMessages(false);
      }
    }
  }, []);

  const startDraftSession = useCallback((dto?: CreateSessionDto) => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    latestMessageReqRef.current += 1;
    activeSessionIdRef.current = '';
    setActiveSessionId('');
    const nextDraft = {
      title: dto?.title?.trim() || 'New chat',
      focusContext: dto?.focusContext ?? null,
    };
    draftSessionRef.current = nextDraft;
    setDraftSession(nextDraft);
    setMessages([]);
    setIsLoadingMessages(false);
    setError(null);
    setIsInsufficientCredits(false);
    setLastFailedPrompt(null);
    setLastFailedAttachment(null);
    setLastFailedFocus(null);
    pendingKeyRef.current = null;
  }, []);

  const switchSession = useCallback(
    async (sessionId: string) => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      draftSessionRef.current = null;
      setDraftSession(null);
      activeSessionIdRef.current = sessionId;
      setActiveSessionId(sessionId);
      setError(null);
      setIsInsufficientCredits(false);
      setLastFailedPrompt(null);
      setLastFailedAttachment(null);
      setLastFailedFocus(null);
      pendingKeyRef.current = null;
      // Clear previous conversation immediately so stale messages never flash under the new session title.
      setMessages([]);
      await loadSessionMessages(sessionId);
    },
    [loadSessionMessages]
  );

  const createNewSession = useCallback(
    async (titleOrDto?: string | CreateSessionDto): Promise<HunterSession | null> => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      draftSessionRef.current = null;
      setDraftSession(null);
      setError(null);
      setIsInsufficientCredits(false);
      setLastFailedPrompt(null);
      setLastFailedAttachment(null);
      setLastFailedFocus(null);
      pendingKeyRef.current = null;
      latestMessageReqRef.current += 1;
      // Clear previous conversation right away so old chat never flashes during launch.
      setMessages([]);
      setIsLoadingMessages(true);
      const dto: CreateSessionDto =
        typeof titleOrDto === 'string'
          ? { title: titleOrDto }
          : (titleOrDto ?? {});
      try {
        const res = await hunterService.createSession(dto);
        setSessions((prev) => [res.data, ...prev.filter((s) => s.id !== res.data.id)]);
        activeSessionIdRef.current = res.data.id;
        setActiveSessionId(res.data.id);
        await loadSessionMessages(res.data.id);
        await refreshSessions(res.data.id);
        return res.data;
      } catch (err) {
        setIsLoadingMessages(false);
        setError(formatHunterErrorMessage(err, 'Unable to create a new conversation.'));
        return null;
      }
    },
    [loadSessionMessages, refreshSessions]
  );

  const updateActiveSessionFocus = useCallback(
    async (focus: HunterFocusContext | null): Promise<HunterSession | null> => {
      const targetId = activeSessionIdRef.current;
      if (!targetId) {
        const nextDraft = {
          title: draftSessionRef.current?.title || focus?.label || 'New chat',
          focusContext: focus,
        };
        draftSessionRef.current = nextDraft;
        setDraftSession(nextDraft);
        return null;
      }
      setSessions((prev) =>
        prev.map((s) => (s.id === targetId ? { ...s, focusContext: focus } : s))
      );
      try {
        const res = await hunterService.updateSessionFocus(targetId, focus);
        setSessions((prev) =>
          prev.map((s) => (s.id === targetId ? res.data : s))
        );
        return res.data;
      } catch (err) {
        setError(formatHunterErrorMessage(err, 'Unable to update active chat context.'));
        return null;
      }
    },
    []
  );

  const deleteSession = useCallback(
    async (sessionId: string) => {
      setError(null);
      const wasActive = activeSessionIdRef.current === sessionId;
      try {
        await hunterService.deleteSession(sessionId);
        const updated = await refreshSessions();
        if (updated.length === 0) {
          startDraftSession();
          return;
        }
        if (wasActive) {
          await switchSession(updated[0].id);
        }
      } catch (err) {
        setError(formatHunterErrorMessage(err, 'Unable to delete conversation.'));
      }
    },
    [refreshSessions, startDraftSession, switchSession]
  );

  const sendMessage = useCallback(
    async (
      promptText: string,
      attachment?: HunterAttachment,
      focusContext?: HunterFocusContext | null,
    ): Promise<boolean> => {
      const rawTrimmed = promptText.trim();
      const trimmed = rawTrimmed || (attachment ? 'Import my attached CV into CV Studio' : '');
      if (!trimmed || isHunting) return false;

      setIsHunting(true);
      setError(null);
      setIsInsufficientCredits(false);
      setLastFailedPrompt(null);
      setLastFailedAttachment(null);
      setLastFailedFocus(null);

      const effectiveFocus = focusContext ?? draftSessionRef.current?.focusContext ?? null;
      let targetSessionId = activeSessionIdRef.current;
      if (!targetSessionId) {
        const draftTitle = draftSessionRef.current?.title || 'New Hunt';
        try {
          const created = await hunterService.createSession({
            title: draftTitle,
            focusContext: effectiveFocus,
          });
          const createdSession: HunterSession =
            effectiveFocus && !created.data.focusContext
              ? { ...created.data, focusContext: effectiveFocus }
              : created.data;
          targetSessionId = createdSession.id;
          draftSessionRef.current = null;
          setDraftSession(null);
          activeSessionIdRef.current = targetSessionId;
          setActiveSessionId(targetSessionId);
          setSessions((prev) => [
            createdSession,
            ...prev.filter((s) => s.id !== createdSession.id),
          ]);
        } catch (err) {
          setIsHunting(false);
          setError(formatHunterErrorMessage(err, 'Unable to start a conversation right now.'));
          return false;
        }
      }

      const focusKey = [
        effectiveFocus?.cvDocumentId || '',
        effectiveFocus?.pipelineItemId || effectiveFocus?.vacancyId || '',
        effectiveFocus?.auditId || '',
      ]
        .filter(Boolean)
        .join(':');
      const baseScope = attachment ? `${trimmed}::${attachment.name}` : trimmed;
      const idempotencyScope = focusKey ? `${baseScope}::${focusKey}` : baseScope;
      if (
        !pendingKeyRef.current ||
        pendingKeyRef.current.sessionId !== targetSessionId ||
        pendingKeyRef.current.prompt !== idempotencyScope
      ) {
        pendingKeyRef.current = {
          sessionId: targetSessionId,
          prompt: idempotencyScope,
          key: createIdempotencyKey(),
        };
      }

      const now = Date.now();
      const userMsg: HunterMessage = {
        id: `user-${now}`,
        role: 'user',
        content: trimmed,
        timestamp: now,
        ...(attachment?.name ? { attachmentName: attachment.name } : {}),
        ...(effectiveFocus ? { focusContext: effectiveFocus } : {}),
      };
      const streamingId = `agent-stream-${now}`;
      const streamingPlaceholder: HunterMessage = {
        id: streamingId,
        role: 'agent',
        content: '',
        timestamp: now + 1,
        isStreaming: true,
        steps: [],
        jobs: [],
      };

      setMessages((prev) => [...prev, userMsg, streamingPlaceholder]);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      let sawCvMutation = false;
      let sawPipelineMutation = false;
      let sawVacancyMutation = false;

      const invalidateMutationDomains = (
        cvChanged: boolean,
        pipeChanged: boolean,
        vacanciesChanged = false
      ) => {
        if (cvChanged) {
          queryClient.invalidateQueries({ queryKey: queryKeys.cv.all });
          queryClient.invalidateQueries({ queryKey: queryKeys.vacancies.all });
          queryClient.invalidateQueries({ queryKey: queryKeys.pipeline.all });
        } else if (pipeChanged) {
          queryClient.invalidateQueries({ queryKey: queryKeys.pipeline.all });
          queryClient.invalidateQueries({ queryKey: ['vacancies', 'daily-deck'] });
          if (vacanciesChanged) {
            queryClient.invalidateQueries({ queryKey: queryKeys.vacancies.all });
          }
        } else if (vacanciesChanged) {
          queryClient.invalidateQueries({ queryKey: queryKeys.vacancies.all });
        }
        queryClient.invalidateQueries({ queryKey: queryKeys.billing.wallet() });
        queryClient.invalidateQueries({ queryKey: queryKeys.billing.ledger() });
      };

      try {
        const outcome = await hunterService.sendPromptStream(
          {
            prompt: trimmed,
            sessionId: targetSessionId,
            idempotencyKey: pendingKeyRef.current.key,
            pipelineItemId: effectiveFocus?.pipelineItemId,
            vacancyId: effectiveFocus?.vacancyId,
            cvDocumentId: effectiveFocus?.cvDocumentId,
            auditId: effectiveFocus?.auditId,
            file: attachment,
          },
          {
            onStep: (step) => {
              if (step.status === 'completed') {
                const metaType = (step.meta as { type?: string } | undefined)?.type;
                if (metaType === 'cv_updated' || metaType === 'cv_tailored') {
                  sawCvMutation = true;
                } else if (metaType === 'pipeline_updated') {
                  sawPipelineMutation = true;
                }
              }
              if (activeSessionIdRef.current !== targetSessionId) return;
              setMessages((prev) =>
                prev.map((m) => {
                  if (m.id !== streamingId) return m;
                  const existing = m.steps ?? [];
                  const idx = existing.findIndex((s) => s.id === step.id);
                  const nextSteps =
                    idx >= 0
                      ? existing.map((s, i) => (i === idx ? step : s))
                      : [...existing, step];
                  return { ...m, steps: nextSteps };
                })
              );
            },
            onJobs: (jobs) => {
              if (jobs.length > 0) {
                sawVacancyMutation = true;
              }
              if (activeSessionIdRef.current !== targetSessionId) return;
              setMessages((prev) =>
                prev.map((m) => (m.id === streamingId ? { ...m, jobs } : m))
              );
            },
            onDelta: (delta) => {
              if (activeSessionIdRef.current !== targetSessionId) return;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === streamingId ? { ...m, content: m.content + delta } : m
                )
              );
            },
          },
          controller.signal
        );

        pendingKeyRef.current = null;

        if (activeSessionIdRef.current === targetSessionId) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === streamingId ? { ...outcome.message, isStreaming: false } : m
            )
          );
        }
        if (outcome.session) {
          setSessions((prev) =>
            prev.map((s) => (s.id === outcome.session!.id ? outcome.session! : s))
          );
        }

        if (outcome.subscription || outcome.wallet) {
          useAuthStore.setState((prev) => ({
            subscription: outcome.subscription ?? prev.subscription,
            wallet: outcome.wallet ?? prev.wallet,
          }));
        }
        const hasCvUpdate =
          sawCvMutation ||
          outcome.mutated?.includes('cv') ||
          Boolean(extractCvUpdateFromSteps(outcome.message.steps)) ||
          extractCvTailoredUpdatesFromSteps(outcome.message.steps).length > 0;
        const hasPipelineUpdate =
          sawPipelineMutation ||
          outcome.mutated?.includes('pipeline') ||
          extractPipelineUpdatesFromSteps(outcome.message.steps).length > 0;
        const hasVacancyUpdate =
          sawVacancyMutation || Boolean(outcome.mutated?.includes('vacancies'));

        invalidateMutationDomains(hasCvUpdate, hasPipelineUpdate, hasVacancyUpdate);

        await refreshSessions(targetSessionId);
        return true;
      } catch (err) {
        invalidateMutationDomains(sawCvMutation, sawPipelineMutation, sawVacancyMutation);
        if (isAbortError(err)) {
          pendingKeyRef.current = null;
          if (activeSessionIdRef.current === targetSessionId) {
            setMessages((prev) =>
              prev.flatMap((m) => {
                if (m.id !== streamingId) return [m];
                const abortedSteps = m.steps?.map((s) =>
                  s.status === 'running' || s.status === 'pending'
                    ? { ...s, status: 'failed' as const }
                    : s
                );
                const hasPartial =
                  m.content.trim().length > 0 ||
                  (m.jobs?.length ?? 0) > 0 ||
                  Boolean(
                    abortedSteps &&
                      !isTrivialPlanOnlySteps(abortedSteps) &&
                      abortedSteps.some((s) => s.status === 'completed' || s.status === 'failed')
                  );
                return hasPartial ? [{ ...m, steps: abortedSteps, isStreaming: false }] : [];
              })
            );
          }
          return false;
        }
        if (activeSessionIdRef.current === targetSessionId) {
          setMessages((prev) =>
            prev.filter((m) => m.id !== userMsg.id && m.id !== streamingId)
          );
        }
        setLastFailedPrompt(trimmed);
        setLastFailedAttachment(attachment ?? null);
        setLastFailedFocus(effectiveFocus);
        setIsInsufficientCredits(err instanceof ApiRequestError && err.status === 402);
        setError(formatHunterErrorMessage(err, "Couldn't finish hunting right now. No credits were used."));
        return false;
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setIsHunting(false);
      }
    },
    [isHunting, refreshSessions]
  );

  const stopGeneration = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const retryLastPrompt = useCallback(async (): Promise<boolean> => {
    if (!lastFailedPrompt && !lastFailedAttachment) {
      setError(null);
      setIsInsufficientCredits(false);
      const list = await refreshSessions();
      const targetId = activeSessionIdRef.current || list[0]?.id;
      if (targetId) {
        await loadSessionMessages(targetId);
      }
      return true;
    }
    return sendMessage(
      lastFailedPrompt ?? '',
      lastFailedAttachment ?? undefined,
      lastFailedFocus,
    );
  }, [
    lastFailedAttachment,
    lastFailedFocus,
    lastFailedPrompt,
    loadSessionMessages,
    refreshSessions,
    sendMessage,
  ]);

  const clearError = useCallback(() => {
    setError(null);
    setIsInsufficientCredits(false);
    setLastFailedPrompt(null);
    setLastFailedAttachment(null);
    setLastFailedFocus(null);
  }, []);

  const clearChat = useCallback(async (): Promise<void> => {
    setError(null);
    setIsInsufficientCredits(false);
    try {
      const targetId = activeSessionIdRef.current;
      if (!targetId) return;
      await hunterService.clearHistory(targetId);
      await loadSessionMessages(targetId);
    } catch (err) {
      setError(formatHunterErrorMessage(err, 'Unable to reset conversation.'));
    }
  }, [loadSessionMessages]);

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      setIsInitialLoading(true);
      try {
        const sessionList = await refreshSessions();
        if (!mounted) return;
        if (
          deferInitialLoadRef.current ||
          draftSessionRef.current ||
          activeSessionIdRef.current
        ) {
          return;
        }
        if (sessionList.length === 0) {
          startDraftSession();
          return;
        }
        startDraftSession();
      } finally {
        if (mounted) {
          setIsInitialLoading(false);
        }
      }
    };
    init();
    return () => {
      mounted = false;
    };
  }, [loadSessionMessages, refreshSessions, startDraftSession]);

  const activeSession = useMemo<HunterSession | null>(() => {
    if (activeSessionId) {
      return sessions.find((s) => s.id === activeSessionId) || null;
    }
    if (draftSession) {
      return {
        id: '',
        title: draftSession.title,
        createdAt: 0,
        updatedAt: 0,
        jobsFoundCount: 0,
        focusContext: draftSession.focusContext,
      };
    }
    return null;
  }, [sessions, activeSessionId, draftSession]);

  const latestSuggestedPrompts = useMemo(() => {
    return getLatestSuggestedPrompts(messages, isHunting);
  }, [isHunting, messages]);

  return {
    sessions,
    activeSessionId,
    activeSession,
    isDraftSession: Boolean(!activeSessionId && draftSession),
    messages,
    isInitialLoading,
    isLoadingMessages,
    isHunting,
    isInsufficientCredits,
    error,
    lastFailedPrompt,
    suggestedPrompts: latestSuggestedPrompts,
    sendMessage,
    stopGeneration,
    retryLastPrompt,
    clearError,
    clearChat,
    switchSession,
    startDraftSession,
    createNewSession,
    updateActiveSessionFocus,
    deleteSession,
    refreshSessions,
  };
}
