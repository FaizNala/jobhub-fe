import { camelize, parseApiTimestamp, snakize, toNumericApiId } from '@/services/api/api-utils';
import { mapApiWalletSnapshot } from '@/modules/billing/billing.mapper';
import {
  ATSMatchResult,
  ApiCvAudit,
  ApiCvAuditDashboard,
  ApiCvAuditExecution,
  AuditTier,
  CalculateATSDto,
  CandidateProfile,
  CvAudit,
  CvAuditDashboard,
  CvAuditExecutionOutcome,
  CvAuditRewrite,
  RunCvAuditDto,
  UpdateProfileDto,
  WorkModelType,
} from './cv.types';

export type ApiCandidateProfile = Record<string, unknown> & {
  updated_at?: string | number | null;
  created_at?: string | number | null;
};
export type ApiATSMatchResult = Record<string, unknown>;

const VALID_WORK_MODELS = new Set<WorkModelType>(['Remote', 'Hybrid', 'On-Site']);

/** Ensures entry IDs are non-empty and unique even on legacy AI-merged duplicate records. */
export function dedupeEntryIds<T extends { id?: string }>(items: T[], prefix: string): T[] {
  const seen = new Set<string>();
  let seq = 1;
  return items.map((item) => {
    const raw = typeof item.id === 'string' ? item.id.trim() : '';
    if (raw && !seen.has(raw)) {
      seen.add(raw);
      return raw === item.id ? item : { ...item, id: raw };
    }
    let nextId = '';
    do {
      nextId = `${prefix}-${seq++}`;
    } while (seen.has(nextId));
    seen.add(nextId);
    return { ...item, id: nextId };
  });
}

export function mapApiProfileToCandidateProfile(raw: ApiCandidateProfile): CandidateProfile {
  const data = camelize<Partial<CandidateProfile>>(raw);
  const workModels = (data.preferences?.workModels ?? []).filter((m): m is WorkModelType =>
    VALID_WORK_MODELS.has(m)
  );

  return {
    id: String(data.id ?? ''),
    fullName: data.fullName ?? '',
    headline: data.headline ?? '',
    summary: data.summary ?? '',
    location: data.location ?? '',
    contact: data.contact
      ? {
          email: data.contact.email ?? '',
          location: data.contact.location ?? data.location ?? '',
          phone: data.contact.phone,
          portfolio: data.contact.portfolio,
          github: data.contact.github,
          linkedin: data.contact.linkedin,
        }
      : undefined,
    preferences: data.preferences
      ? {
          targetRoles: data.preferences.targetRoles ?? [],
          minCompensation: data.preferences.minCompensation ?? '',
          salaryMin: typeof data.preferences.salaryMin === 'number' ? data.preferences.salaryMin : undefined,
          salaryCurrency: data.preferences.salaryCurrency,
          salaryPeriod: data.preferences.salaryPeriod,
          workModels: workModels.length > 0 ? workModels : ['Remote'],
          targetLocations: data.preferences.targetLocations ?? [],
        }
      : undefined,
    skills: data.skills ?? [],
    hardSkills: data.hardSkills ?? [],
    softSkills: data.softSkills ?? [],
    experiences: dedupeEntryIds(
      (data.experiences ?? []).map((item) => ({
        ...item,
        highlights: item.highlights ?? [],
      })),
      'exp'
    ),
    projects: dedupeEntryIds(
      (data.projects ?? []).map((item) => ({
        ...item,
        techStack: item.techStack ?? [],
        highlights: item.highlights ?? [],
      })),
      'proj'
    ),
    organizations: dedupeEntryIds(data.organizations ?? [], 'org'),
    education: dedupeEntryIds(data.education ?? [], 'edu'),
    certifications: dedupeEntryIds(data.certifications ?? [], 'cert'),
    updatedAt: parseApiTimestamp(raw.updated_at ?? raw.created_at),
  };
}

export function mapUpdateProfileDtoToPayload(dto: UpdateProfileDto): Record<string, unknown> {
  return snakize(dto) as Record<string, unknown>;
}

export function mapApiATSMatchToResult(raw: ApiATSMatchResult): ATSMatchResult {
  const data = camelize<Partial<ATSMatchResult>>(raw);
  return {
    score: data.score ?? 0,
    matchedKeywords: data.matchedKeywords ?? [],
    missingKeywords: data.missingKeywords ?? [],
    suggestions: data.suggestions ?? [],
  };
}

export function mapCalculateATSDtoToPayload(dto: CalculateATSDto) {
  const resolvedId = toNumericApiId(dto.jobId);
  return {
    vacancy_id: resolvedId,
    job_id: resolvedId,
    target_requirements: dto.targetRequirements,
  };
}

const MICRO_USD_PER_CREDIT = 1000;

function microUsdToCredits(microUsd: number): number {
  if (!Number.isFinite(microUsd) || microUsd <= 0) return 0;
  return Math.max(1, Math.ceil(microUsd / MICRO_USD_PER_CREDIT));
}

function normalizeAuditTier(raw?: string): AuditTier {
  return raw === 'deep' ? 'deep' : 'standard';
}

export function mapApiAuditToCvAudit(raw: ApiCvAudit): CvAudit {
  const res = raw.result ?? {};
  const rewrites: CvAuditRewrite[] = Array.isArray(res.bullet_rewrites)
    ? res.bullet_rewrites.map((item) => ({
        section: item?.section ?? '',
        ...(item?.target_type ? { targetType: item.target_type } : {}),
        ...(item?.source_id ? { sourceId: item.source_id } : {}),
        ...(item?.bullet_index !== undefined ? { bulletIndex: item.bullet_index } : {}),
        original: item?.original ?? '',
        suggested: item?.suggested ?? '',
        reason: item?.reason ?? '',
        ...(typeof item?.verified === 'boolean' ? { verified: item.verified } : {}),
        ...(Array.isArray(item?.unverified_claims)
          ? { unverifiedClaims: item.unverified_claims }
          : {}),
      }))
    : [];

  return {
    id: String(raw.id ?? ''),
    vacancyId:
      raw.vacancy_id !== undefined && raw.vacancy_id !== null && String(raw.vacancy_id).trim() !== ''
        ? String(raw.vacancy_id)
        : null,
    ...(raw.cv_document_id !== undefined && raw.cv_document_id !== null && String(raw.cv_document_id).trim() !== ''
      ? { cvDocumentId: String(raw.cv_document_id) }
      : {}),
    ...(typeof raw.cv_version === 'number' ? { cvVersion: raw.cv_version } : {}),
    ...(raw.cv_title ? { cvTitle: raw.cv_title } : {}),
    ...(raw.vacancy_title ? { vacancyTitle: raw.vacancy_title } : {}),
    ...(raw.vacancy_company ? { vacancyCompany: raw.vacancy_company } : {}),
    ...(Array.isArray(raw.applied_indices)
      ? { appliedIndices: raw.applied_indices.filter((n): n is number => typeof n === 'number') }
      : {}),
    ...(typeof raw.applied_cv_version === 'number'
      ? { appliedCvVersion: raw.applied_cv_version }
      : {}),
    ...(typeof raw.current_cv_version === 'number' ? { currentCvVersion: raw.current_cv_version } : {}),
    ...(raw.cv_kind === 'base' || raw.cv_kind === 'tailored' ? { cvKind: raw.cv_kind } : {}),
    ...(raw.source_cv_id !== undefined && raw.source_cv_id !== null && String(raw.source_cv_id).trim() !== ''
      ? { sourceCvId: String(raw.source_cv_id) }
      : {}),
    ...(typeof raw.is_stale === 'boolean' ? { isStale: raw.is_stale } : {}),
    ...(typeof raw.can_apply === 'boolean' ? { canApply: raw.can_apply } : {}),
    ...(typeof raw.is_vacancy_active === 'boolean' ? { isVacancyActive: raw.is_vacancy_active } : {}),
    tier: normalizeAuditTier(raw.tier),
    modelUsed: raw.model_used ?? '',
    result: {
      overallScore: Math.max(0, Math.min(100, Number(res.overall_score ?? 0))),
      ...(typeof res.baseline_score === 'number' ? { baselineScore: res.baseline_score } : {}),
      ...(res.score_mode === 'vacancy_match' || res.score_mode === 'general_cv'
        ? { scoreMode: res.score_mode }
        : {}),
      ...(res.rubric_version ? { rubricVersion: res.rubric_version } : {}),
      ...(typeof res.deterministic_score === 'number'
        ? { deterministicScore: res.deterministic_score }
        : {}),
      ...(typeof res.semantic_score === 'number' ? { semanticScore: res.semantic_score } : {}),
      ...(Array.isArray(res.detected_issues)
        ? { detectedIssues: res.detected_issues.filter((s): s is string => typeof s === 'string') }
        : {}),
      summary: res.summary ?? '',
      strengths: Array.isArray(res.strengths) ? res.strengths : [],
      gaps: Array.isArray(res.gaps) ? res.gaps : [],
      missingKeywords: Array.isArray(res.missing_keywords) ? res.missing_keywords : [],
      bulletRewrites: rewrites,
    },
    promptTokens: Number(raw.prompt_tokens ?? 0),
    completionTokens: Number(raw.completion_tokens ?? 0),
    cachedTokens: Number(raw.cached_tokens ?? 0),
    costCredits: microUsdToCredits(Number(raw.cost_micro_usd ?? 0)),
    createdAt: parseApiTimestamp(raw.created_at),
  };
}

export function mapApiAuditDashboard(raw: ApiCvAuditDashboard): CvAuditDashboard {
  const audits = Array.isArray(raw.audits) ? raw.audits.map(mapApiAuditToCvAudit) : [];
  const meta = raw.meta ?? {};

  return {
    audits,
    meta: {
      tier: normalizeAuditTier(meta.tier),
      estimatedCredits: Number(meta.estimated_credits ?? 5),
      availableCredits: Number(meta.available_credits ?? 0),
      aiConfigured: Boolean(meta.ai_configured ?? true),
    },
  };
}

export function mapApiAuditExecutionOutcome(
  raw: ApiCvAuditExecution,
  replayed: boolean
): CvAuditExecutionOutcome {
  const snapshot = mapApiWalletSnapshot({
    subscription: raw.subscription,
    wallet: raw.wallet,
  });

  return {
    audit: mapApiAuditToCvAudit(raw.audit ?? { id: '' }),
    subscription: snapshot.subscription,
    wallet: snapshot.wallet,
    replayed,
  };
}

export function mapRunCvAuditDtoToPayload(dto: RunCvAuditDto): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  if (dto.vacancyId && dto.vacancyId.trim().length > 0) {
    payload.vacancy_id = toNumericApiId(dto.vacancyId);
  }
  if (dto.cvDocumentId && dto.cvDocumentId.trim().length > 0) {
    const cvId = toNumericApiId(dto.cvDocumentId);
    if (cvId > 0) {
      payload.cv_document_id = cvId;
    }
  }
  if (dto.idempotencyKey && dto.idempotencyKey.trim().length > 0) {
    payload.idempotency_key = dto.idempotencyKey.trim();
  }
  return payload;
}
