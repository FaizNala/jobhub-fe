import { apiClient } from '@/services/api/api-client';
import type { ApiResponse } from '@/services/api/api.types';
import {
  mapApiCvDocument,
  mapApiCvDocumentList,
  mapApiCvSnapshot,
  mapApiTailorOutcome,
  mapCvDocumentDtoToPayload,
  mapTailorDtoToPayload,
} from './cv-documents.mapper';
import type {
  CreateBaseCvDto,
  CvDocument,
  CvDocumentListResult,
  CvSnapshot,
  TailorCvDto,
  TailorCvOutcome,
  UpdateCvDocumentDto,
} from './cv.types';

let MOCK_DOCS: CvDocument[] = [
  {
    id: 'cv-mock-1',
    kind: 'base',
    title: 'Software Engineer CV',
    targetRole: 'Software Engineer',
    isPrimary: true,
    includeInMatching: true,
    templateId: 'classic_ats',
    version: 1,
    headline: 'Senior Mobile Engineer & Systems Architect',
    summary:
      'Mobile engineer with 6+ years shipping high-performance React Native & iOS architectures.',
    skills: ['React Native', 'TypeScript', 'Expo'],
    hardSkills: ['React Native', 'TypeScript', 'Expo', 'GraphQL'],
    softSkills: ['Technical Leadership', 'Mentorship'],
    experiences: [],
    projects: [],
    organizations: [],
    education: [],
    certifications: [],
    isReadOnly: false,
    updatedAt: Date.now(),
  },
];

export const cvDocumentsService = {
  list: async (signal?: AbortSignal): Promise<ApiResponse<CvDocumentListResult>> => {
    if (apiClient.getMockMode()) {
      await new Promise((r) => setTimeout(r, 40));
      return {
        success: true,
        status: 200,
        data: {
          documents: [...MOCK_DOCS],
          entitlements: {
            effectivePlanSlug: 'pro',
            isPro: true,
            maxBaseCvs: 5,
            allowedTemplates: [
              'classic_ats',
              'modern_executive',
              'compact_technical',
              'editorial_clean',
            ],
            multiCvMatching: true,
            maxContextTokens: 64000,
          },
          activeBaseCount: MOCK_DOCS.filter((d) => d.kind === 'base').length,
          activeTailoredCount: MOCK_DOCS.filter((d) => d.kind === 'tailored').length,
          roleCoverage: MOCK_DOCS.filter((d) => d.kind === 'base').map((d) => ({
            role: d.targetRole,
            source: 'cv' as const,
            coveredByCvId: d.id,
            coveredByTitle: d.title,
            isFallback: false,
          })),
          effectiveDiscoveryRoles: MOCK_DOCS.filter((d) => d.kind === 'base').map(
            (d) => d.targetRole
          ),
        },
      };
    }

    const res = await apiClient.get<Record<string, unknown>>('/api/v1/cv/documents', { signal });
    return {
      ...res,
      data: mapApiCvDocumentList(res.data ?? {}),
    };
  },

  getById: async (id: string, signal?: AbortSignal): Promise<ApiResponse<CvDocument>> => {
    if (apiClient.getMockMode()) {
      const found = MOCK_DOCS.find((d) => d.id === id);
      if (!found) throw { status: 404, message: 'CV document not found' };
      return { success: true, status: 200, data: { ...found } };
    }
    const res = await apiClient.get<Record<string, unknown>>(`/api/v1/cv/documents/${id}`, {
      signal,
    });
    return {
      ...res,
      data: mapApiCvDocument(res.data ?? {}),
    };
  },

  createBase: async (dto: CreateBaseCvDto): Promise<ApiResponse<CvDocument>> => {
    if (apiClient.getMockMode()) {
      const created: CvDocument = {
        id: `cv-mock-${Date.now()}`,
        kind: 'base',
        title: dto.title,
        targetRole: dto.targetRole,
        seniority: dto.seniority,
        salaryMinOverride: dto.salaryMinOverride,
        workplaceTypesOverride: dto.workplaceTypesOverride,
        isPrimary: MOCK_DOCS.filter((d) => d.kind === 'base').length === 0,
        includeInMatching: dto.includeInMatching ?? true,
        templateId: dto.templateId ?? 'classic_ats',
        contactOverride: dto.contactOverride,
        version: 1,
        headline: dto.headline ?? '',
        summary: dto.summary ?? '',
        skills: dto.skills ?? [],
        hardSkills: dto.hardSkills ?? [],
        softSkills: dto.softSkills ?? [],
        experiences: dto.experiences ?? [],
        projects: dto.projects ?? [],
        organizations: dto.organizations ?? [],
        education: dto.education ?? [],
        certifications: dto.certifications ?? [],
        isReadOnly: false,
        updatedAt: Date.now(),
      };
      MOCK_DOCS = [...MOCK_DOCS, created];
      return { success: true, status: 201, data: created };
    }

    const res = await apiClient.post<Record<string, unknown>, Record<string, unknown>>(
      '/api/v1/cv/documents',
      mapCvDocumentDtoToPayload(dto)
    );
    return {
      ...res,
      data: mapApiCvDocument(res.data ?? {}),
    };
  },

  update: async (id: string, dto: UpdateCvDocumentDto): Promise<ApiResponse<CvDocument>> => {
    if (apiClient.getMockMode()) {
      const idx = MOCK_DOCS.findIndex((d) => d.id === id);
      if (idx === -1) throw { status: 404, message: 'CV document not found' };
      const next: CvDocument = {
        ...MOCK_DOCS[idx],
        ...dto,
        version: MOCK_DOCS[idx].version + 1,
        updatedAt: Date.now(),
      };
      MOCK_DOCS[idx] = next;
      return { success: true, status: 200, data: next };
    }

    const res = await apiClient.put<Record<string, unknown>, Record<string, unknown>>(
      `/api/v1/cv/documents/${id}`,
      mapCvDocumentDtoToPayload(dto)
    );
    return {
      ...res,
      data: mapApiCvDocument(res.data ?? {}),
    };
  },

  archive: async (id: string): Promise<ApiResponse<void>> => {
    if (apiClient.getMockMode()) {
      MOCK_DOCS = MOCK_DOCS.filter((d) => d.id !== id);
      return { success: true, status: 204, data: undefined };
    }
    return apiClient.delete<void>(`/api/v1/cv/documents/${id}`);
  },

  setPrimary: async (id: string): Promise<ApiResponse<CvDocument>> => {
    if (apiClient.getMockMode()) {
      MOCK_DOCS = MOCK_DOCS.map((d) => ({
        ...d,
        isPrimary: d.id === id,
      }));
      const promoted = MOCK_DOCS.find((d) => d.id === id);
      if (!promoted) throw { status: 404, message: 'CV document not found' };
      return { success: true, status: 200, data: promoted };
    }
    const res = await apiClient.post<Record<string, unknown>>(
      `/api/v1/cv/documents/${id}/set-primary`,
      undefined
    );
    return {
      ...res,
      data: mapApiCvDocument(res.data ?? {}),
    };
  },

  tailor: async (dto: TailorCvDto): Promise<ApiResponse<TailorCvOutcome>> => {
    if (apiClient.getMockMode()) {
      await new Promise((r) => setTimeout(r, 200));
      const base = MOCK_DOCS.find((d) => d.id === dto.sourceCvId) ?? MOCK_DOCS[0];
      const tailored: CvDocument = {
        ...base,
        id: `cv-tailored-${dto.vacancyId}`,
        kind: 'tailored',
        title: `Tailored CV`,
        isPrimary: false,
        includeInMatching: false,
        targetVacancyId: dto.vacancyId,
        sourceCvId: base.id,
        version: 1,
        updatedAt: Date.now(),
      };
      return {
        success: true,
        status: 201,
        data: {
          cvDocument: tailored,
          atsBefore: { score: 68, matchedKeywords: ['TypeScript'], missingKeywords: ['Go'], suggestions: [] },
          atsAfter: { score: 86, matchedKeywords: ['TypeScript', 'Architecture'], missingKeywords: ['Go'], suggestions: [] },
          report: {
            verified: true,
            unverifiedClaims: [],
            droppedUnknownIds: [],
            suggestedSkillsToConfirm: ['Go'],
            rationale: 'Aligned summary and bullet emphasis.',
          },
          updated: false,
          modelUsed: 'mock-model',
          costCredits: 4,
        },
      };
    }

    const res = await apiClient.post<Record<string, unknown>, Record<string, unknown>>(
      '/api/v1/cv/tailor',
      mapTailorDtoToPayload(dto),
      { timeoutMs: 60000 }
    );
    return {
      ...res,
      data: mapApiTailorOutcome(res.data ?? {}),
    };
  },

  getSnapshot: async (id: string, signal?: AbortSignal): Promise<ApiResponse<CvSnapshot>> => {
    if (apiClient.getMockMode()) {
      throw { status: 404, message: 'Snapshot unavailable in mock mode' };
    }
    const res = await apiClient.get<Record<string, unknown>>(`/api/v1/cv/snapshots/${id}`, {
      signal,
    });
    return {
      ...res,
      data: mapApiCvSnapshot(res.data ?? {}),
    };
  },
};
