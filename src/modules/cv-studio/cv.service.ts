import { apiClient } from '@/services/api/api-client';
import { ApiResponse } from '@/services/api/api.types';
import { MOCK_JOBS } from '@/constants/mock-jobs';
import {
  ApiATSMatchResult,
  ApiCandidateProfile,
  mapApiATSMatchToResult,
  mapApiAuditDashboard,
  mapApiAuditExecutionOutcome,
  mapApiProfileToCandidateProfile,
  mapCalculateATSDtoToPayload,
  mapRunCvAuditDtoToPayload,
  mapUpdateProfileDtoToPayload,
} from './cv.mapper';
import {
  ApiCvAuditDashboard,
  ApiCvAuditExecution,
  ApplyAuditFixesDto,
  ApplyAuditFixesResult,
  CandidateProfile,
  ATSMatchResult,
  CvAuditDashboard,
  CvAuditExecutionOutcome,
  RunCvAuditDto,
  UpdateProfileDto,
  CalculateATSDto,
} from './cv.types';
import { mapApiCvDocument } from './cv-documents.mapper';
import { toNumericApiId } from '@/services/api/api-utils';

let MOCK_PROFILE: CandidateProfile = {
  id: 'cand-1',
  fullName: 'Alex Vance',
  headline: 'Senior Mobile Engineer & Systems Architect',
  summary:
    'Mobile engineer with 6+ years shipping high-performance React Native & iOS architectures. Experienced in offline sync, native modules, and micro-frontend design systems.',
  location: 'San Francisco, CA',
  contact: {
    email: 'alex.vance@example.com',
    phone: '+1 (415) 890-2134',
    location: 'San Francisco, CA',
    portfolio: 'https://alexvance.dev',
    github: 'github.com/alexvance',
    linkedin: 'linkedin.com/in/alexvance',
  },
  preferences: {
    targetRoles: ['Senior React Native Engineer', 'Mobile Solutions Architect'],
    minCompensation: '$150k - $210k / year',
    workModels: ['Remote', 'Hybrid'],
    targetLocations: ['San Francisco, CA', 'Remote (US)'],
  },
  skills: [
    'React Native',
    'TypeScript',
    'Expo',
    'iOS / Swift',
    'State Architecture',
    'GraphQL',
    'CI/CD Pipelines',
    'System Design',
  ],
  hardSkills: [
    'React Native & Expo SDK',
    'TypeScript & JavaScript (ESNext)',
    'Swift & Objective-C',
    'Kotlin & Android NDK',
    'GraphQL & RESTful APIs',
    'Zustand / Redux Toolkit',
    'SQLite / WatermelonDB Offline Sync',
    'Fastlane & GitHub Actions CI/CD',
    'Performance Profiling (Systrace/Flipper)',
  ],
  softSkills: [
    'Technical System Design & Architecture RFCs',
    'Cross-Functional Squad Leadership',
    'Mentorship & Code Quality Advocacy',
    'Sprint Scope Negotiation',
    'Asynchronous Engineering Communication',
  ],
  experiences: [
    {
      id: 'exp-1',
      company: 'Veloce Labs',
      role: 'Lead Mobile Engineer',
      period: '2023 - Present',
      location: 'San Francisco, CA',
      highlights: [
        'Architected React Native core migration yielding 40% reduction in cold launch time across 1.2M devices',
        'Built cross-platform design token system adopted across iOS and Android apps, reducing ticket churn by 25%',
        'Mentored 5 junior engineers and established zero-regression automated integration test suite',
      ],
    },
    {
      id: 'exp-2',
      company: 'Pulse Digital',
      role: 'Senior React Native Developer',
      period: '2021 - 2023',
      location: 'New York, NY (Remote)',
      highlights: [
        'Maintained 99.9% crash-free session rate across 500k monthly active users',
        'Implemented biometrics and offline SQLite storage layer, cutting network data consumption by 35%',
        'Integrated modular Apple Pay and Google Pay checkout flows boosting conversion by 18%',
      ],
    },
  ],
  projects: [
    {
      id: 'proj-1',
      name: 'OpenFlow Mobile Engine',
      role: 'Creator & Maintainer',
      period: '2023 - Present',
      techStack: ['React Native', 'TypeScript', 'C++ TurboModules'],
      overview: 'Open-source high-throughput offline data streaming engine for hybrid client apps.',
      highlights: [
        'Achieved 12,000+ GitHub stars and adoption by 3 YC-backed production apps',
        'Reduced device battery overhead during continuous background sync by 32%',
      ],
      url: 'https://github.com/alexvance/openflow-engine',
    },
    {
      id: 'proj-2',
      name: 'PulseDesign Token Compiler',
      role: 'Lead Architect',
      period: '2022 - 2023',
      techStack: ['Figma Tokens', 'React Native', 'Style Dictionary'],
      overview: 'Enterprise design system token compiler syncing Figma variables to cross-platform codebases.',
      highlights: [
        'Decreased UI implementation cycle time from 14 days to 4 days across engineering squads',
        'Supported WCAG AAA automated contrast validation out of the box',
      ],
      url: 'https://pulsedesign.dev',
    },
  ],
  organizations: [
    {
      id: 'org-1',
      organization: 'Bay Area Mobile Developers Community',
      role: 'Co-Organizer & Technical Speaker',
      period: '2022 - Present',
      description: 'Organize quarterly architecture meetups with 400+ active mobile engineers.',
      highlights: [
        'Hosted 6 technical panel sessions on React Native Architecture and Native Interop',
      ],
    },
    {
      id: 'org-2',
      organization: 'UC Berkeley Open Source Guild',
      role: 'Student Mentor',
      period: '2019 - 2020',
      description: 'Mentored 30+ undergraduates contributing to mainstream open source repositories.',
    },
  ],
  education: [
    {
      id: 'edu-1',
      school: 'University of California, Berkeley',
      degree: 'Bachelor of Science (B.S.)',
      field: 'Computer Science & Software Systems',
      year: '2016 - 2020',
      gpa: '3.85 / 4.0',
      highlights: [
        'Dean’s Honor List (Top 5% of class) across all 8 academic semesters',
        'Senior Capstone: High-throughput distributed RPC engine in Rust and TypeScript',
      ],
    },
  ],
  certifications: [
    {
      id: 'cert-1',
      name: 'AWS Certified Solutions Architect - Associate',
      issuer: 'Amazon Web Services',
      issueDate: '2024',
      credentialUrl: 'https://aws.amazon.com/verification',
    },
    {
      id: 'cert-2',
      name: 'Meta Certified React Native Specialist',
      issuer: 'Meta / Coursera',
      issueDate: '2022',
    },
  ],
  updatedAt: Date.now(),
};

export { calculateCvHealth } from './cv-health';

export const cvService = {
  /**
   * Fetch candidate master profile from gateway
   */
  getProfile: async (signal?: AbortSignal): Promise<ApiResponse<CandidateProfile>> => {
    if (apiClient.getMockMode()) {
      await new Promise(r => setTimeout(r, 40));
      return { success: true, status: 200, data: { ...MOCK_PROFILE } };
    }

    const response = await apiClient.get<ApiCandidateProfile>('/api/v1/cv/profile', { signal });
    return {
      ...response,
      data: mapApiProfileToCandidateProfile(response.data),
    };
  },

  /**
   * Update candidate master profile
   */
  updateProfile: async (dto: UpdateProfileDto): Promise<ApiResponse<CandidateProfile>> => {
    if (apiClient.getMockMode()) {
      await new Promise(r => setTimeout(r, 60));
      MOCK_PROFILE = {
        ...MOCK_PROFILE,
        ...dto,
        updatedAt: Date.now(),
      };
      return { success: true, status: 200, data: { ...MOCK_PROFILE } };
    }

    const response = await apiClient.put<ApiCandidateProfile, Record<string, unknown>>(
      '/api/v1/cv/profile',
      mapUpdateProfileDtoToPayload(dto)
    );
    return {
      ...response,
      data: mapApiProfileToCandidateProfile(response.data),
    };
  },

  /**
   * Calculate ATS Keyword Match & Gap analysis against target vacancy
   */
  calculateATS: async (dto: CalculateATSDto): Promise<ApiResponse<ATSMatchResult>> => {
    if (apiClient.getMockMode()) {
      await new Promise(r => setTimeout(r, 80));
      const targetJob = MOCK_JOBS.find(j => j.id === dto.jobId);
      const targetTags = targetJob ? targetJob.tags : ['TypeScript', 'Mobile Architecture'];

      const candidateSkills = MOCK_PROFILE.skills.map(s => s.toLowerCase());
      const matched: string[] = [];
      const missing: string[] = [];

      targetTags.forEach(tag => {
        const lower = tag.toLowerCase();
        if (candidateSkills.some(s => s.includes(lower) || lower.includes(s))) {
          matched.push(tag);
        } else {
          missing.push(tag);
        }
      });

      const score = Math.round(
        ((matched.length + 2) / (targetTags.length + 2)) * 100
      );

      return {
        success: true,
        status: 200,
        data: {
          score: Math.min(100, Math.max(65, score)),
          matchedKeywords: matched.length > 0 ? matched : ['React Native', 'TypeScript'],
          missingKeywords: missing.length > 0 ? missing : ['Distributed Systems'],
          suggestions: [
            `Highlight production experience with ${targetJob?.company || 'target company'} core competencies.`,
            'Quantify performance metrics (e.g. bundle size reduction, FPS improvements).',
          ],
        },
      };
    }

    const response = await apiClient.post<
      ApiATSMatchResult,
      ReturnType<typeof mapCalculateATSDtoToPayload>
    >('/api/v1/cv/calculate-ats', mapCalculateATSDtoToPayload(dto));
    return {
      ...response,
      data: mapApiATSMatchToResult(response.data),
    };
  },

  /**
   * List saved AI CV audits alongside current tier, estimated cost, and credit availability
   */
  getAudits: async (
    signal?: AbortSignal,
    cvDocumentId?: string
  ): Promise<ApiResponse<CvAuditDashboard>> => {
    if (apiClient.getMockMode()) {
      await new Promise((r) => setTimeout(r, 40));
      return {
        success: true,
        status: 200,
        data: {
          audits: [],
          meta: {
            tier: 'standard',
            estimatedCredits: 5,
            availableCredits: 500,
            aiConfigured: true,
          },
        },
      };
    }

    const numCvId = cvDocumentId ? toNumericApiId(cvDocumentId) : 0;
    const query = numCvId > 0 ? `?cv_document_id=${numCvId}` : '';
    const response = await apiClient.get<ApiCvAuditDashboard>(`/api/v1/cv/audits${query}`, { signal });
    return {
      ...response,
      data: mapApiAuditDashboard(response.data ?? {}),
    };
  },

  /**
   * Deterministically apply saved bullet rewrites and keywords from an audit at 0 AI credits
   */
  applyAuditFixes: async (
    auditId: string,
    dto: ApplyAuditFixesDto
  ): Promise<ApiResponse<ApplyAuditFixesResult>> => {
    if (apiClient.getMockMode()) {
      throw { status: 404, message: 'Apply fixes unavailable in mock mode' };
    }
    const payload: Record<string, unknown> = {};
    if (dto.rewriteIndices && dto.rewriteIndices.length > 0) {
      payload.rewrite_indices = dto.rewriteIndices;
    }
    if (dto.addKeywords && dto.addKeywords.length > 0) {
      payload.add_keywords = dto.addKeywords;
    }
    if (typeof dto.expectedVersion === 'number' && dto.expectedVersion > 0) {
      payload.expected_version = dto.expectedVersion;
    }
    const response = await apiClient.post<Record<string, unknown>, Record<string, unknown>>(
      `/api/v1/cv/audits/${auditId}/apply`,
      payload
    );
    const raw = response.data ?? {};
    return {
      ...response,
      data: {
        auditId: String(raw.audit_id ?? auditId),
        cvDocument: mapApiCvDocument((raw.cv_document as Record<string, unknown>) ?? {}),
        appliedRewrites: Array.isArray(raw.applied_rewrites) ? (raw.applied_rewrites as number[]) : [],
        skippedRewrites: Array.isArray(raw.skipped_rewrites)
          ? (raw.skipped_rewrites as { index: number; reason: string }[])
          : [],
        addedKeywords: Array.isArray(raw.added_keywords) ? (raw.added_keywords as string[]) : [],
        version: Number(raw.version ?? 1),
      },
    };
  },

  /**
   * Trigger a credit-backed AI CV review (extended 60s timeout matching upstream model latency)
   */
  runAudit: async (dto: RunCvAuditDto): Promise<ApiResponse<CvAuditExecutionOutcome>> => {
    if (apiClient.getMockMode()) {
      await new Promise((r) => setTimeout(r, 250));
      return {
        success: true,
        status: 201,
        data: {
          replayed: false,
          audit: {
            id: `mock-audit-${Date.now()}`,
            vacancyId: dto.vacancyId ?? null,
            tier: 'standard',
            modelUsed: 'openai/gpt-4o-mini',
            promptTokens: 860,
            completionTokens: 290,
            cachedTokens: 0,
            costCredits: 3,
            createdAt: Date.now(),
            result: {
              overallScore: 84,
              summary: 'Strong product engineering baseline. Quantify latency and reliability wins.',
              strengths: ['End-to-end ownership across mobile and API layers'],
              gaps: ['Add concrete uptime and p95 latency numbers in recent roles'],
              missingKeywords: ['Observability', 'SLO'],
              bulletRewrites: [
                {
                  section: 'Experience',
                  original: 'Engineered mobile sync and offline storage.',
                  suggested: 'Architected offline-first mobile sync cutting cold-start data failures by 38%.',
                  reason: 'Pairs technical ownership with measurable user reliability.',
                },
              ],
            },
          },
        },
      };
    }

    const response = await apiClient.post<ApiCvAuditExecution, Record<string, unknown>>(
      '/api/v1/cv/audit',
      mapRunCvAuditDtoToPayload(dto),
      { timeoutMs: 60000 }
    );

    return {
      ...response,
      data: mapApiAuditExecutionOutcome(response.data ?? {}, response.status === 200),
    };
  },
};

