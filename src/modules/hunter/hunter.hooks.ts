import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as Crypto from 'expo-crypto';
import { ApiRequestError } from '@/services/api/api-client';
import { queryClient, queryKeys } from '@/services/api/query-client';
import { useAuthStore } from '@/modules/auth/auth.store';
import {
  extractCvUpdateFromSteps,
  extractPipelineUpdatesFromSteps,
  formatHunterErrorMessage,
} from './hunter.mapper';
import { hunterService } from './hunter.service';
import {
  HunterAttachment,
  HunterFocusContext,
  HunterMessage,
  HunterSession,
} from './hunter.types';

export function useHunterChat() {
  const [sessions, setSessions] = useState<HunterSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [messages, setMessages] = useState<HunterMessage[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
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

  const latestMessageReqRef = useRef(0);
  const pendingKeyRef = useRef<{ sessionId: string; prompt: string; key: string } | null>(null);

  const refreshSessions = useCallback(async (preferredId?: string): Promise<HunterSession[]> => {
    try {
      const res = await hunterService.getSessions();
      setSessions(res.data);
      const currentTarget = preferredId || activeSessionIdRef.current;
      if (res.data.length > 0 && !res.data.some((s) => s.id === currentTarget)) {
        const fallbackId = res.data[0].id;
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

  const switchSession = useCallback(
    async (sessionId: string) => {
      activeSessionIdRef.current = sessionId;
      setActiveSessionId(sessionId);
      setError(null);
      setIsInsufficientCredits(false);
      setLastFailedPrompt(null);
      setLastFailedAttachment(null);
      setLastFailedFocus(null);
      pendingKeyRef.current = null;
      await loadSessionMessages(sessionId);
    },
    [loadSessionMessages]
  );

  const createNewSession = useCallback(
    async (title?: string): Promise<HunterSession | null> => {
      setError(null);
      setIsInsufficientCredits(false);
      setLastFailedPrompt(null);
      setLastFailedAttachment(null);
      setLastFailedFocus(null);
      pendingKeyRef.current = null;
      try {
        const res = await hunterService.createSession({ title });
        await refreshSessions(res.data.id);
        await switchSession(res.data.id);
        return res.data;
      } catch (err) {
        setError(formatHunterErrorMessage(err, 'Unable to create a new conversation.'));
        return null;
      }
    },
    [refreshSessions, switchSession]
  );

  const deleteSession = useCallback(
    async (sessionId: string) => {
      setError(null);
      try {
        await hunterService.deleteSession(sessionId);
        const updated = await refreshSessions();
        if (updated.length === 0) {
          await createNewSession('New Hunt');
          return;
        }
        if (activeSessionIdRef.current === sessionId) {
          await switchSession(updated[0].id);
        }
      } catch (err) {
        setError(formatHunterErrorMessage(err, 'Unable to delete conversation.'));
      }
    },
    [createNewSession, refreshSessions, switchSession]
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

      let targetSessionId = activeSessionIdRef.current;
      if (!targetSessionId) {
        try {
          const created = await hunterService.createSession({ title: 'New Hunt' });
          targetSessionId = created.data.id;
          activeSessionIdRef.current = targetSessionId;
          setActiveSessionId(targetSessionId);
          setSessions((prev) => [created.data, ...prev]);
        } catch (err) {
          setIsHunting(false);
          setError(formatHunterErrorMessage(err, 'Unable to start a conversation right now.'));
          return false;
        }
      }

      const focusKey = focusContext?.pipelineItemId || focusContext?.vacancyId || '';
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
          key: Crypto.randomUUID(),
        };
      }

      const now = Date.now();
      const displayContent = attachment
        ? `[Attached PDF: ${attachment.name}]\n${trimmed}`
        : trimmed;
      const userMsg: HunterMessage = {
        id: `user-${now}`,
        role: 'user',
        content: displayContent,
        timestamp: now,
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

      try {
        const outcome = await hunterService.sendPromptStream(
          {
            prompt: trimmed,
            sessionId: targetSessionId,
            idempotencyKey: pendingKeyRef.current.key,
            pipelineItemId: focusContext?.pipelineItemId,
            vacancyId: focusContext?.vacancyId,
            file: attachment,
          },
          {
            onStep: (step) => {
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
          }
        );

        pendingKeyRef.current = null;

        if (activeSessionIdRef.current === targetSessionId) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === streamingId ? { ...outcome.message, isStreaming: false } : m
            )
          );
        }

        if (outcome.subscription || outcome.wallet) {
          useAuthStore.setState((prev) => ({
            subscription: outcome.subscription ?? prev.subscription,
            wallet: outcome.wallet ?? prev.wallet,
          }));
        }
        const hasCvUpdate =
          outcome.mutated?.includes('cv') || Boolean(extractCvUpdateFromSteps(outcome.message.steps));
        const hasPipelineUpdate =
          outcome.mutated?.includes('pipeline') ||
          extractPipelineUpdatesFromSteps(outcome.message.steps).length > 0;

        if (hasCvUpdate) {
          queryClient.invalidateQueries({ queryKey: queryKeys.cv.profile() });
          queryClient.invalidateQueries({ queryKey: queryKeys.vacancies.all });
          queryClient.invalidateQueries({ queryKey: queryKeys.pipeline.all });
        } else if (hasPipelineUpdate) {
          queryClient.invalidateQueries({ queryKey: queryKeys.pipeline.all });
        }
        queryClient.invalidateQueries({ queryKey: queryKeys.billing.wallet() });
        queryClient.invalidateQueries({ queryKey: queryKeys.billing.ledger() });

        await refreshSessions(targetSessionId);
        return true;
      } catch (err) {
        if (activeSessionIdRef.current === targetSessionId) {
          setMessages((prev) =>
            prev.filter((m) => m.id !== userMsg.id && m.id !== streamingId)
          );
        }
        setLastFailedPrompt(trimmed);
        setLastFailedAttachment(attachment ?? null);
        setLastFailedFocus(focusContext ?? null);
        setIsInsufficientCredits(err instanceof ApiRequestError && err.status === 402);
        setError(formatHunterErrorMessage(err, "Couldn't finish hunting right now. No credits were used."));
        return false;
      } finally {
        setIsHunting(false);
      }
    },
    [isHunting, refreshSessions]
  );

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
        let sessionList = await refreshSessions();
        if (!mounted) return;
        if (sessionList.length === 0) {
          try {
            const created = await hunterService.createSession({ title: 'New Hunt' });
            if (!mounted) return;
            sessionList = [created.data];
            setSessions(sessionList);
          } catch {
            // Keep clean empty state if initial session creation is offline
          }
        }
        const initialId = sessionList[0]?.id;
        if (initialId) {
          activeSessionIdRef.current = initialId;
          setActiveSessionId(initialId);
          await loadSessionMessages(initialId);
        }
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
  }, [loadSessionMessages, refreshSessions]);

  const activeSession = useMemo(() => {
    return sessions.find((s) => s.id === activeSessionId) || null;
  }, [sessions, activeSessionId]);

  const latestSuggestedPrompts = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].suggestedPrompts && messages[i].suggestedPrompts!.length > 0) {
        return messages[i].suggestedPrompts!;
      }
    }
    return [];
  }, [messages]);

  return {
    sessions,
    activeSessionId,
    activeSession,
    messages,
    isInitialLoading,
    isLoadingMessages,
    isHunting,
    isInsufficientCredits,
    error,
    lastFailedPrompt,
    suggestedPrompts: latestSuggestedPrompts,
    sendMessage,
    retryLastPrompt,
    clearError,
    clearChat,
    switchSession,
    createNewSession,
    deleteSession,
    refreshSessions,
  };
}
