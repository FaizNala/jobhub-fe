import { fetch as expoFetch } from 'expo/fetch';
import { apiClient, ApiRequestError, formatNetworkError, isAbortError } from '@/services/api/api-client';
import { ApiResponse } from '@/services/api/api.types';
import { MOCK_JOBS } from '@/constants/mock-jobs';
import {
  ApiHunterMessage,
  ApiHunterSession,
  mapApiHunterExecutionOutcome,
  mapApiHunterJobsPayload,
  mapApiHunterMessage,
  mapApiHunterSession,
  mapApiHunterStepPayload,
  mapSendPromptDtoToPayload,
  parseSSEBuffer,
} from './hunter.mapper';
import {
  CreateSessionDto,
  HunterExecutionOutcome,
  HunterMessage,
  HunterSession,
  HunterStreamCallbacks,
  SendPromptDto,
} from './hunter.types';

function createWelcomeMessage(): HunterMessage {
  return {
    id: 'msg-welcome',
    role: 'agent',
    content:
      'Specify your target role, compensation benchmark, or target companies to scout verified opportunities across curated boards and ATS feeds.',
    timestamp: Date.now() - 3600000,
    suggestedPrompts: [
      'Find Remote Senior Engineer roles paying >$150k',
      'Look for Hybrid UX/UI Design Lead jobs',
      'Search Finance & Strategy Manager openings',
    ],
  };
}

let MOCK_SESSIONS: HunterSession[] = [
  {
    id: 'sess-1',
    title: 'Senior React Native ($150k+)',
    createdAt: Date.now() - 86400000,
    updatedAt: Date.now() - 3600000,
    lastSnippet: 'Found 2 verified roles from Greenhouse & Lever boards.',
    jobsFoundCount: 2,
  },
];

let MOCK_SESSION_MESSAGES: Record<string, HunterMessage[]> = {
  'sess-1': [createWelcomeMessage()],
};

export const hunterService = {
  getSessions: async (): Promise<ApiResponse<HunterSession[]>> => {
    if (apiClient.isHunterMockMode()) {
      await new Promise((r) => setTimeout(r, 40));
      return { success: true, status: 200, data: MOCK_SESSIONS.map((s) => ({ ...s })) };
    }

    const res = await apiClient.get<ApiHunterSession[]>('/api/v1/hunter/sessions');
    return {
      ...res,
      data: Array.isArray(res.data) ? res.data.map(mapApiHunterSession) : [],
    };
  },

  getSessionMessages: async (sessionId: string): Promise<ApiResponse<HunterMessage[]>> => {
    if (apiClient.isHunterMockMode()) {
      await new Promise((r) => setTimeout(r, 40));
      const msgs = MOCK_SESSION_MESSAGES[sessionId] || [createWelcomeMessage()];
      return { success: true, status: 200, data: [...msgs] };
    }

    const res = await apiClient.get<ApiHunterMessage[]>(
      `/api/v1/hunter/sessions/${sessionId}/messages`
    );
    return {
      ...res,
      data: Array.isArray(res.data) ? res.data.map(mapApiHunterMessage) : [],
    };
  },

  createSession: async (dto?: CreateSessionDto): Promise<ApiResponse<HunterSession>> => {
    if (apiClient.isHunterMockMode()) {
      await new Promise((r) => setTimeout(r, 40));
      const newSession: HunterSession = {
        id: `sess-${Date.now()}`,
        title: dto?.title || 'New Hunt',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        lastSnippet: 'Session started.',
        jobsFoundCount: 0,
      };
      MOCK_SESSIONS.unshift(newSession);
      MOCK_SESSION_MESSAGES[newSession.id] = [createWelcomeMessage()];
      return { success: true, status: 201, data: { ...newSession } };
    }

    const res = await apiClient.post<ApiHunterSession, CreateSessionDto>(
      '/api/v1/hunter/sessions',
      dto ?? {}
    );
    return {
      ...res,
      data: mapApiHunterSession(res.data ?? {}),
    };
  },

  deleteSession: async (sessionId: string): Promise<ApiResponse<void>> => {
    if (apiClient.isHunterMockMode()) {
      await new Promise((r) => setTimeout(r, 30));
      MOCK_SESSIONS = MOCK_SESSIONS.filter((s) => s.id !== sessionId);
      delete MOCK_SESSION_MESSAGES[sessionId];
      return { success: true, status: 200, data: undefined };
    }

    return apiClient.delete<void>(`/api/v1/hunter/sessions/${sessionId}`);
  },

  sendPrompt: async (dto: SendPromptDto): Promise<ApiResponse<HunterExecutionOutcome>> => {
    if (apiClient.isHunterMockMode()) {
      await new Promise((r) => setTimeout(r, 500));
      const now = Date.now();
      const targetSessionId = dto.sessionId || MOCK_SESSIONS[0]?.id || 'sess-1';
      const trimmedPrompt = (dto.prompt || '').trim();
      const matchedJobs = MOCK_JOBS.slice(0, 2);

      const agentReply: HunterMessage = {
        id: `msg-${now}`,
        role: 'agent',
        content: `Found ${matchedJobs.length} roles matching your criteria.`,
        timestamp: now,
        steps: [
          {
            id: `step-1-${now}`,
            label: 'Parsed search criteria and preferences',
            status: 'completed',
            timestamp: now - 300,
          },
          {
            id: `step-2-${now}`,
            label: `Matched ${matchedJobs.length} verified role listings`,
            status: 'completed',
            timestamp: now,
          },
        ],
        jobs: matchedJobs,
        suggestedPrompts: [
          `Search more ${matchedJobs[0]?.workplaceType || 'Remote'} roles like ${matchedJobs[0]?.title || 'this'}`,
        ],
      };

      if (!MOCK_SESSION_MESSAGES[targetSessionId]) {
        MOCK_SESSION_MESSAGES[targetSessionId] = [createWelcomeMessage()];
      }
      if (trimmedPrompt) {
        MOCK_SESSION_MESSAGES[targetSessionId].push({
          id: `msg-user-${now}`,
          role: 'user',
          content: trimmedPrompt,
          timestamp: now - 1,
        });
      }
      MOCK_SESSION_MESSAGES[targetSessionId].push(agentReply);
      return { success: true, status: 200, data: { message: agentReply } };
    }

    const res = await apiClient.post<Record<string, unknown>, Record<string, unknown>>(
      '/api/v1/hunter/prompt',
      mapSendPromptDtoToPayload(dto),
      { timeoutMs: 60000 }
    );
    return {
      ...res,
      data: mapApiHunterExecutionOutcome(res.data ?? {}),
    };
  },

  sendPromptStream: async (
    dto: SendPromptDto,
    callbacks: HunterStreamCallbacks,
    signal?: AbortSignal
  ): Promise<HunterExecutionOutcome> => {
    if (apiClient.isHunterMockMode()) {
      const now = Date.now();
      callbacks.onStep?.({
        id: 'step-intent',
        label: 'Analyzing target role and filters',
        status: 'running',
        timestamp: now,
      });
      await new Promise((r) => setTimeout(r, 180));
      const res = await hunterService.sendPrompt(dto);
      res.data.message.steps?.forEach((s) => callbacks.onStep?.(s));
      if (res.data.message.jobs) callbacks.onJobs?.(res.data.message.jobs);
      callbacks.onDelta?.(res.data.message.content);
      callbacks.onDone?.(res.data);
      return res.data;
    }

    const sessionId = dto.sessionId?.trim();
    if (!sessionId) {
      const fallbackRes = await hunterService.sendPrompt(dto);
      callbacks.onDone?.(fallbackRes.data);
      return fallbackRes.data;
    }

    const url = `${apiClient.getBaseUrl()}/api/v1/hunter/sessions/${sessionId}/stream`;
    const token = apiClient.getAuthToken();
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
    const onExternalAbort = () => controller?.abort(signal?.reason);
    if (controller && signal) {
      if (signal.aborted) controller.abort(signal.reason);
      else signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    let timedOut = false;
    const timer =
      controller !== undefined
        ? setTimeout(() => {
            timedOut = true;
            controller.abort();
          }, 60000)
        : undefined;

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const response = await expoFetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: dto.prompt.trim(),
          idempotency_key: dto.idempotencyKey?.trim() || undefined,
        }),
        signal: controller?.signal,
      });

      if (!response.ok) {
        let payload: any = null;
        try {
          payload = await response.json();
        } catch {
          payload = null;
        }
        throw new ApiRequestError(
          response.status,
          payload?.message || response.statusText || 'API request failed',
          payload,
          payload?.errors
        );
      }

      const reader = response.body?.getReader?.();
      if (!reader) {
        const fallbackRes = await hunterService.sendPrompt(dto);
        callbacks.onDone?.(fallbackRes.data);
        return fallbackRes.data;
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let finalOutcome: HunterExecutionOutcome | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parsed = parseSSEBuffer(buffer);
        buffer = parsed.rest;

        for (const frame of parsed.frames) {
          let payload: any = null;
          try {
            payload = JSON.parse(frame.data);
          } catch {
            continue;
          }

          if (frame.event === 'step') {
            callbacks.onStep?.(mapApiHunterStepPayload(payload));
          } else if (frame.event === 'jobs') {
            callbacks.onJobs?.(mapApiHunterJobsPayload(payload));
          } else if (frame.event === 'delta' && typeof payload?.text === 'string') {
            callbacks.onDelta?.(payload.text);
          } else if (frame.event === 'done' && payload) {
            finalOutcome = mapApiHunterExecutionOutcome(payload);
            callbacks.onDone?.(finalOutcome);
          } else if (frame.event === 'error') {
            throw new ApiRequestError(
              502,
              payload?.message || "Couldn't finish hunting right now. No credits were used."
            );
          }
        }
      }

      if (!finalOutcome) {
        throw new ApiRequestError(502, "Couldn't finish hunting right now. No credits were used.");
      }

      return finalOutcome;
    } catch (err) {
      if (err instanceof ApiRequestError) throw err;
      if (!timedOut && (signal?.aborted || isAbortError(err))) throw err;
      throw formatNetworkError(err, { baseUrl: apiClient.getBaseUrl(), timedOut });
    } finally {
      if (timer) clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onExternalAbort);
    }
  },

  clearHistory: async (sessionId: string): Promise<ApiResponse<void>> => {
    if (apiClient.isHunterMockMode()) {
      await new Promise((r) => setTimeout(r, 30));
      MOCK_SESSION_MESSAGES[sessionId] = [createWelcomeMessage()];
      return { success: true, status: 200, data: undefined };
    }

    return apiClient.delete<void>(`/api/v1/hunter/sessions/${sessionId}/messages`);
  },
};
