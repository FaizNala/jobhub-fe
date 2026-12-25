import { Platform } from 'react-native';
import { fetch as expoFetch } from 'expo/fetch';
import { File as ExpoFile } from 'expo-file-system';
import { apiClient, ApiRequestError, formatNetworkError, isAbortError } from '@/services/api/api-client';
import { toNumericApiId } from '@/services/api/api-utils';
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
  mapFocusContextToApiPayload,
  mapSendPromptDtoToPayload,
  parseSSEBuffer,
} from './hunter.mapper';
import {
  CreateSessionDto,
  HunterExecutionOutcome,
  HunterFocusContext,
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
        title: dto?.title || dto?.focusContext?.label || 'New Hunt',
        createdAt: Date.now(),
        updatedAt: Date.now(),
        lastSnippet: 'Session started.',
        jobsFoundCount: 0,
        focusContext: dto?.focusContext ?? null,
      };
      MOCK_SESSIONS.unshift(newSession);
      MOCK_SESSION_MESSAGES[newSession.id] = [createWelcomeMessage()];
      return { success: true, status: 201, data: { ...newSession } };
    }

    const focusPayload = mapFocusContextToApiPayload(dto?.focusContext);
    const payload: Record<string, unknown> = {
      ...(dto?.title?.trim() ? { title: dto.title.trim() } : {}),
      ...(focusPayload ? { focus_context: focusPayload } : {}),
    };

    const res = await apiClient.post<ApiHunterSession, Record<string, unknown>>(
      '/api/v1/hunter/sessions',
      payload
    );
    return {
      ...res,
      data: mapApiHunterSession(res.data ?? {}),
    };
  },

  updateSessionFocus: async (
    sessionId: string,
    focusContext: HunterFocusContext | null,
  ): Promise<ApiResponse<HunterSession>> => {
    if (apiClient.isHunterMockMode()) {
      await new Promise((r) => setTimeout(r, 30));
      const existing = MOCK_SESSIONS.find((s) => s.id === sessionId);
      if (existing) {
        existing.focusContext = focusContext;
        existing.updatedAt = Date.now();
      }
      return {
        success: true,
        status: 200,
        data: existing
          ? { ...existing }
          : {
              id: sessionId,
              title: 'New Hunt',
              createdAt: Date.now(),
              updatedAt: Date.now(),
              jobsFoundCount: 0,
              focusContext,
            },
      };
    }

    const focusPayload = mapFocusContextToApiPayload(focusContext);
    const res = await apiClient.patch<ApiHunterSession, Record<string, unknown>>(
      `/api/v1/hunter/sessions/${sessionId}`,
      focusPayload ? { focus_context: focusPayload } : { clear_focus: true }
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
      const hasAttachment = Boolean(dto.file);
      const matchedJobs = hasAttachment ? MOCK_JOBS.slice(0, 1) : MOCK_JOBS.slice(0, 2);

      const steps = hasAttachment
        ? [
            {
              id: 'step-intent',
              label: 'Analyzed attached resume PDF',
              status: 'completed' as const,
              timestamp: now - 300,
            },
            {
              id: 'step-cv-update',
              label: 'Updated CV Studio profile',
              status: 'completed' as const,
              timestamp: now - 150,
              meta: {
                type: 'cv_updated',
                mode: 'merge',
                summary_items: ['Updated Headline', '+2 Experiences', '+5 Skills'],
              },
            },
            {
              id: 'step-search',
              label: `Matched ${matchedJobs.length} verified role listings`,
              status: 'completed' as const,
              timestamp: now,
            },
          ]
        : [
            {
              id: `step-1-${now}`,
              label: 'Parsed search criteria and preferences',
              status: 'completed' as const,
              timestamp: now - 300,
            },
            {
              id: `step-2-${now}`,
              label: `Matched ${matchedJobs.length} verified role listings`,
              status: 'completed' as const,
              timestamp: now,
            },
          ];

      const agentReply: HunterMessage = {
        id: `msg-${now}`,
        role: 'agent',
        content: hasAttachment
          ? `Extracted ${dto.file?.name || 'your CV'}, updated your CV Studio profile cleanly, and matched ${matchedJobs.length} relevant opening.`
          : `Found ${matchedJobs.length} roles matching your criteria.`,
        timestamp: now,
        steps,
        jobs: matchedJobs,
        suggestedPrompts: [
          `Search more ${matchedJobs[0]?.workplaceType || 'Remote'} roles like ${matchedJobs[0]?.title || 'this'}`,
        ],
      };

      if (!MOCK_SESSION_MESSAGES[targetSessionId]) {
        MOCK_SESSION_MESSAGES[targetSessionId] = [createWelcomeMessage()];
      }
      const displayPrompt = hasAttachment
        ? `[Attached PDF: ${dto.file?.name}]\n${trimmedPrompt || 'Import my attached CV into CV Studio'}`
        : trimmedPrompt;
      if (displayPrompt) {
        MOCK_SESSION_MESSAGES[targetSessionId].push({
          id: `msg-user-${now}`,
          role: 'user',
          content: displayPrompt,
          timestamp: now - 1,
        });
      }
      MOCK_SESSION_MESSAGES[targetSessionId].push(agentReply);
      return { success: true, status: 200, data: { message: agentReply } };
    }

    if (dto.file) {
      const formData = await buildHunterFormData(dto, true);
      const res = await apiClient.postForm<Record<string, unknown>>(
        '/api/v1/hunter/prompt',
        formData,
        { timeoutMs: 120000 }
      );
      return {
        ...res,
        data: mapApiHunterExecutionOutcome(res.data ?? {}),
      };
    }

    const res = await apiClient.post<Record<string, unknown>, Record<string, unknown>>(
      '/api/v1/hunter/prompt',
      mapSendPromptDtoToPayload(dto),
      { timeoutMs: 120000 }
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
          }, 120000)
        : undefined;

    try {
      const isMultipart = Boolean(dto.file);
      const headers: Record<string, string> = {
        Accept: 'text/event-stream',
        ...(isMultipart ? {} : { 'Content-Type': 'application/json' }),
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const body = isMultipart
        ? await buildHunterFormData(dto, false)
        : JSON.stringify(mapSendPromptDtoToPayload({ ...dto, sessionId: undefined }));

      const response = await expoFetch(url, {
        method: 'POST',
        headers,
        body,
        signal: controller?.signal,
      });

      if (!response.ok) {
        if (response.status === 401) {
          apiClient.notifyUnauthorized();
        }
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
            const status = typeof payload?.status === 'number' && payload.status >= 400 ? payload.status : 502;
            throw new ApiRequestError(
              status,
              payload?.message || "Couldn't finish hunting right now. Please try again."
            );
          }
        }
      }

      if (!finalOutcome) {
        throw new ApiRequestError(502, "Connection closed before Hunter finished. Check chat history before retrying.");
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

async function buildHunterFormData(dto: SendPromptDto, includeSessionId: boolean): Promise<FormData> {
  const formData = new FormData();
  const promptText = dto.prompt.trim();
  if (promptText) {
    formData.append('prompt', promptText);
  }
  if (includeSessionId && dto.sessionId) {
    const numId = toNumericApiId(dto.sessionId);
    if (numId > 0) {
      formData.append('session_id', String(numId));
    }
  }
  if (dto.pipelineItemId) {
    const numPipe = toNumericApiId(dto.pipelineItemId);
    if (numPipe > 0) {
      formData.append('pipeline_item_id', String(numPipe));
    }
  }
  if (dto.vacancyId) {
    const numVac = toNumericApiId(dto.vacancyId);
    if (numVac > 0) {
      formData.append('vacancy_id', String(numVac));
    }
  }
  if (dto.cvDocumentId) {
    const numCv = toNumericApiId(dto.cvDocumentId);
    if (numCv > 0) {
      formData.append('cv_document_id', String(numCv));
    }
  }
  if (dto.auditId) {
    const numAudit = toNumericApiId(dto.auditId);
    if (numAudit > 0) {
      formData.append('audit_id', String(numAudit));
    }
  }
  if (dto.idempotencyKey?.trim()) {
    formData.append('idempotency_key', dto.idempotencyKey.trim());
  }
  if (dto.file) {
    if (Platform.OS === 'web' && dto.file.file) {
      formData.append('file', dto.file.file, dto.file.name);
    } else if (Platform.OS === 'web') {
      const fetched = await fetch(dto.file.uri);
      const blob = await fetched.blob();
      formData.append('file', blob, dto.file.name);
    } else {
      const nativeFile = new ExpoFile(dto.file.uri);
      formData.append('file', nativeFile as unknown as Blob);
    }
  }
  return formData;
}
