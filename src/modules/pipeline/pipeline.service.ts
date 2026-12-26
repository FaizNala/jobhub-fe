import { apiClient } from '@/services/api/api-client';
import { toNumericApiId } from '@/services/api/api-utils';
import { ApiResponse } from '@/services/api/api.types';
import { mapApiWalletSnapshot } from '@/modules/billing/billing.mapper';
import { MOCK_JOBS } from '@/constants/mock-jobs';
import {
  ApiPipelineItem,
  mapApiPipelineItem,
  mapCreatePipelineDtoToPayload,
} from './pipeline.mapper';
import {
  PipelineItem,
  PipelineEmailDraft,
  PipelineStage,
  GetPipelineQuery,
  CreatePipelineItemDto,
  UpdatePipelineStageDto,
  AddPipelineNoteDto,
  UpdatePipelineDraftDto,
  GeneratePipelineDraftDto,
  GeneratePipelineDraftOutcome,
} from './pipeline.types';

// In-memory mock store for frontend offline mode
let MOCK_PIPELINE_ITEMS: PipelineItem[] = [
  {
    id: 'pipe-1',
    job: MOCK_JOBS[0], // Uber Senior RN Engineer
    stage: 'interviewing',
    appliedDate: 'Nov 18, 2026',
    nextInterviewDate: 'Nov 26 - Architecture Loop',
    notes: ['Prepared distributed cache system design', 'Reviewed Uber mobile app architecture'],
    atsScore: 94,
    updatedAt: Date.now() - 86400000,
  },
  {
    id: 'pipe-2',
    job: MOCK_JOBS[1], // Amazon Solutions Architect
    stage: 'shortlisted',
    appliedDate: undefined,
    notes: ['Needs Leadership Principles alignment on CV'],
    atsScore: 88,
    updatedAt: Date.now() - 172800000,
  },
  {
    id: 'pipe-3',
    job: MOCK_JOBS[2], // Spotify Product Designer
    stage: 'scouted',
    appliedDate: undefined,
    notes: ['Scouted by AI Hunter based on profile match'],
    atsScore: 81,
    updatedAt: Date.now() - 3600000,
  },
];

export const pipelineService = {
  /**
   * Fetch all pipeline items from backend gateway
   */
  getAll: async (params?: GetPipelineQuery, signal?: AbortSignal): Promise<ApiResponse<PipelineItem[]>> => {
    if (apiClient.getMockMode()) {
      await new Promise(r => setTimeout(r, 60));
      let items = [...MOCK_PIPELINE_ITEMS];
      if (params?.stage && params.stage !== 'all') {
        items = items.filter(i => i.stage === params.stage);
      }
      return { success: true, status: 200, data: items };
    }

    const response = await apiClient.get<ApiPipelineItem[]>('/api/v1/pipeline', {
      signal,
      params: { stage: params?.stage },
    });
    return {
      ...response,
      data: Array.isArray(response.data) ? response.data.map((item) => mapApiPipelineItem(item)) : [],
    };
  },

  /**
   * Fetch single pipeline item by ID
   */
  getById: async (id: string): Promise<ApiResponse<PipelineItem>> => {
    if (apiClient.getMockMode()) {
      await new Promise(r => setTimeout(r, 40));
      const found = MOCK_PIPELINE_ITEMS.find(i => i.id === id);
      if (!found) throw { status: 404, message: `Pipeline item '${id}' not found` };
      return { success: true, status: 200, data: found };
    }

    const response = await apiClient.get<ApiPipelineItem>(`/api/v1/pipeline/${id}`);
    return {
      ...response,
      data: mapApiPipelineItem(response.data),
    };
  },

  /**
   * Add a job to application tracking pipeline
   */
  create: async (dto: CreatePipelineItemDto): Promise<ApiResponse<PipelineItem>> => {
    if (apiClient.getMockMode()) {
      await new Promise(r => setTimeout(r, 60));
      const existing = MOCK_PIPELINE_ITEMS.find(i => i.job.id === dto.job.id);
      if (existing) {
        existing.stage = dto.stage || 'shortlisted';
        existing.updatedAt = Date.now();
        return { success: true, status: 200, data: existing };
      }

      const newItem: PipelineItem = {
        id: `pipe-${Date.now()}`,
        job: dto.job,
        stage: dto.stage || 'shortlisted',
        notes: dto.notes || [],
        atsScore: 85,
        updatedAt: Date.now(),
      };
      MOCK_PIPELINE_ITEMS.unshift(newItem);
      return { success: true, status: 201, data: newItem };
    }

    const response = await apiClient.post<
      ApiPipelineItem,
      ReturnType<typeof mapCreatePipelineDtoToPayload>
    >('/api/v1/pipeline', mapCreatePipelineDtoToPayload(dto));
    return {
      ...response,
      data: mapApiPipelineItem(response.data, dto.job),
    };
  },

  /**
   * Update the stage of an application in Kanban
   */
  updateStage: async (
    id: string,
    stage: PipelineStage,
    cvDocumentId?: string
  ): Promise<ApiResponse<PipelineItem>> => {
    if (apiClient.getMockMode()) {
      await new Promise(r => setTimeout(r, 50));
      const idx = MOCK_PIPELINE_ITEMS.findIndex(i => i.id === id);
      if (idx === -1) throw { status: 404, message: `Pipeline item '${id}' not found` };

      const current = MOCK_PIPELINE_ITEMS[idx];
      const nextAppliedDate =
        stage === 'applied' && !current.appliedDate
          ? new Date().toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })
          : current.appliedDate;

      const updated: PipelineItem = {
        ...current,
        stage,
        appliedDate: nextAppliedDate,
        cvDocumentId: cvDocumentId ?? current.cvDocumentId,
        updatedAt: Date.now(),
      };
      MOCK_PIPELINE_ITEMS[idx] = updated;
      return { success: true, status: 200, data: updated };
    }

    const payload: UpdatePipelineStageDto = { stage };
    if (cvDocumentId) {
      payload.cv_document_id = toNumericApiId(cvDocumentId);
    }
    const response = await apiClient.put<ApiPipelineItem, UpdatePipelineStageDto>(
      `/api/v1/pipeline/${id}/stage`,
      payload
    );
    return {
      ...response,
      data: mapApiPipelineItem(response.data),
    };
  },

  /**
   * Append candidate notes to an active application
   */
  addNote: async (id: string, note: string): Promise<ApiResponse<PipelineItem>> => {
    if (apiClient.getMockMode()) {
      await new Promise(r => setTimeout(r, 30));
      const idx = MOCK_PIPELINE_ITEMS.findIndex(i => i.id === id);
      if (idx === -1) throw { status: 404, message: `Pipeline item '${id}' not found` };

      const current = MOCK_PIPELINE_ITEMS[idx];
      const updated: PipelineItem = {
        ...current,
        notes: [...current.notes, note],
        updatedAt: Date.now(),
      };
      MOCK_PIPELINE_ITEMS[idx] = updated;
      return { success: true, status: 200, data: updated };
    }

    const response = await apiClient.post<ApiPipelineItem, AddPipelineNoteDto>(
      `/api/v1/pipeline/${id}/notes`,
      { note }
    );
    return {
      ...response,
      data: mapApiPipelineItem(response.data),
    };
  },

  /**
   * Save or clear email draft on a pipeline item
   */
  updateDraft: async (id: string, draft: PipelineEmailDraft): Promise<ApiResponse<PipelineItem>> => {
    const cleanDraft: UpdatePipelineDraftDto = {
      to: (draft.to ?? '').trim(),
      subject: (draft.subject ?? '').trim(),
      body: (draft.body ?? '').trim(),
    };
    const hasContent = Boolean(cleanDraft.to || cleanDraft.subject || cleanDraft.body);

    if (apiClient.getMockMode()) {
      await new Promise(r => setTimeout(r, 30));
      const idx = MOCK_PIPELINE_ITEMS.findIndex(i => i.id === id);
      if (idx === -1) throw { status: 404, message: `Pipeline item '${id}' not found` };

      const updated: PipelineItem = {
        ...MOCK_PIPELINE_ITEMS[idx],
        emailDraft: hasContent ? cleanDraft : undefined,
        updatedAt: Date.now(),
      };
      MOCK_PIPELINE_ITEMS[idx] = updated;
      return { success: true, status: 200, data: updated };
    }

    const response = await apiClient.put<ApiPipelineItem, UpdatePipelineDraftDto>(
      `/api/v1/pipeline/${id}/draft`,
      cleanDraft
    );
    return {
      ...response,
      data: mapApiPipelineItem(response.data),
    };
  },

  /**
   * Generate a stage-aware, CV-grounded AI email draft and persist it to the pipeline item
   */
  generateDraft: async (
    id: string,
    dto?: GeneratePipelineDraftDto
  ): Promise<ApiResponse<GeneratePipelineDraftOutcome>> => {
    if (apiClient.getMockMode()) {
      await new Promise(r => setTimeout(r, 220));
      const idx = MOCK_PIPELINE_ITEMS.findIndex(i => i.id === id);
      if (idx === -1) throw { status: 404, message: `Pipeline item '${id}' not found` };
      const current = MOCK_PIPELINE_ITEMS[idx];
      const existingTo = (current.emailDraft?.to ?? '').trim();
      const stage = current.stage;
      const subject =
        stage === 'interviewing'
          ? `Follow-up: ${current.job.title} interview at ${current.job.company}`
          : stage === 'applied'
            ? `Following up on my ${current.job.title} application`
            : stage === 'offered'
              ? `Thank you for the ${current.job.title} offer at ${current.job.company}`
              : stage === 'rejected'
                ? `Thank you for the update on ${current.job.title}`
                : `Application: ${current.job.title} at ${current.job.company}`;
      const body =
        stage === 'interviewing'
          ? `Hi ${current.job.company} Team,\n\nThank you for taking the time to speak with me about the ${current.job.title} role. I enjoyed learning more about the team and remain excited about the opportunity.\n\nPlease let me know if you need any additional information ahead of the next step.\n\nBest regards,`
          : stage === 'applied'
            ? `Hi ${current.job.company} Team,\n\nI wanted to follow up briefly on my application for the ${current.job.title} position. I am very interested in contributing to your team and would welcome the chance to discuss how my background fits.\n\nBest regards,`
            : `Hi ${current.job.company} Team,\n\nI am writing to express my interest in the ${current.job.title} role. My background aligns well with the responsibilities of this position, and I have attached my resume for your review.\n\nThank you for your time and consideration.\n\nBest regards,`;

      const updated: PipelineItem = {
        ...current,
        emailDraft: {
          ...(existingTo ? { to: existingTo } : {}),
          subject,
          body,
        },
        updatedAt: Date.now(),
      };
      MOCK_PIPELINE_ITEMS[idx] = updated;
      return {
        success: true,
        status: 200,
        data: {
          item: updated,
          modelUsed: 'mock-draft',
          costCredits: 0,
        },
      };
    }

    const payload: Record<string, unknown> = {};
    if (dto?.cvDocumentId) {
      const numCv = toNumericApiId(dto.cvDocumentId);
      if (numCv > 0) payload.cv_document_id = numCv;
    }
    if (dto?.idempotencyKey?.trim()) {
      payload.idempotency_key = dto.idempotencyKey.trim();
    }

    const response = await apiClient.post<Record<string, unknown>, Record<string, unknown>>(
      `/api/v1/pipeline/${id}/draft/generate`,
      payload
    );
    const raw = response.data ?? {};
    const walletSnap = mapApiWalletSnapshot({
      subscription: (raw.subscription as Record<string, unknown> | null) ?? undefined,
      wallet: (raw.wallet as Record<string, unknown> | null) ?? undefined,
    });
    const costMicro = Number(raw.cost_micro_usd ?? 0);
    return {
      ...response,
      data: {
        item: mapApiPipelineItem((raw.item as ApiPipelineItem) ?? {}),
        subscription: walletSnap.subscription,
        wallet: walletSnap.wallet,
        modelUsed: String(raw.model_used ?? ''),
        costCredits: costMicro > 0 ? Math.max(1, Math.ceil(costMicro / 1000)) : 0,
      },
    };
  },

  /**
   * Delete application record from pipeline
   */
  delete: async (id: string): Promise<ApiResponse<void>> => {
    if (apiClient.getMockMode()) {
      await new Promise(r => setTimeout(r, 30));
      MOCK_PIPELINE_ITEMS = MOCK_PIPELINE_ITEMS.filter(i => i.id !== id);
      return { success: true, status: 200, data: undefined };
    }

    return apiClient.delete<void>(`/api/v1/pipeline/${id}`);
  },
};
