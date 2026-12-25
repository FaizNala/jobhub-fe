import { camelize, parseApiTimestamp, snakize, toNumericApiId } from '@/services/api/api-utils';
import { mapApiWalletSnapshot } from '@/modules/billing/billing.mapper';
import { dedupeEntryIds, mapApiATSMatchToResult } from './cv.mapper';
import type {
  ContactInfo,
  CreateBaseCvDto,
  CvContactOverride,
  CvDocument,
  CvDocumentKind,
  CvDocumentListResult,
  CvEntitlements,
  CvSnapshot,
  CvTemplateId,
  RoleCoverageEntry,
  TailorCvDto,
  TailorCvOutcome,
  UpdateCvDocumentDto,
  WorkModelType,
} from './cv.types';

const VALID_TEMPLATES = new Set<CvTemplateId>([
  'classic_ats',
  'modern_executive',
  'compact_technical',
  'editorial_clean',
]);
const VALID_WORK_MODELS = new Set<WorkModelType>(['Remote', 'Hybrid', 'On-Site']);

function normalizeTemplateId(raw: unknown): CvTemplateId {
  if (typeof raw === 'string' && VALID_TEMPLATES.has(raw as CvTemplateId)) {
    return raw as CvTemplateId;
  }
  return 'classic_ats';
}

function normalizeKind(raw: unknown): CvDocumentKind {
  return raw === 'tailored' ? 'tailored' : 'base';
}

function normalizeContactOverride(raw: unknown): CvContactOverride | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const rec = raw as Record<string, unknown>;
  const data = camelize<Record<string, any>>(rec);
  const rawShowGitHub = rec.show_github ?? data.showGitHub ?? data.showGithub;
  const rawShowPortfolio = rec.show_portfolio ?? data.showPortfolio;
  return {
    email: data.email,
    phone: data.phone,
    location: data.location,
    portfolio: data.portfolio,
    github: data.github,
    linkedin: data.linkedin,
    showGitHub: typeof rawShowGitHub === 'boolean' ? rawShowGitHub : undefined,
    showPortfolio: typeof rawShowPortfolio === 'boolean' ? rawShowPortfolio : undefined,
  };
}

export function mapApiCvDocument(raw: Record<string, unknown>): CvDocument {
  const data = camelize<Record<string, any>>(raw);
  const workplaceOverride = Array.isArray(data.workplaceTypesOverride)
    ? data.workplaceTypesOverride.filter((m): m is WorkModelType =>
        VALID_WORK_MODELS.has(m as WorkModelType)
      )
    : undefined;

  return {
    id: String(data.id ?? ''),
    kind: normalizeKind(data.kind),
    title: String(data.title ?? ''),
    targetRole: String(data.targetRole ?? ''),
    seniority: typeof data.seniority === 'string' ? data.seniority : undefined,
    salaryMinOverride:
      typeof data.salaryMinOverride === 'number' && Number.isFinite(data.salaryMinOverride)
        ? data.salaryMinOverride
        : undefined,
    workplaceTypesOverride: workplaceOverride && workplaceOverride.length > 0 ? workplaceOverride : undefined,
    isPrimary: Boolean(data.isPrimary),
    includeInMatching: Boolean(data.includeInMatching),
    templateId: normalizeTemplateId(data.templateId),
    contactOverride: normalizeContactOverride(raw.contact_override ?? data.contactOverride),
    targetVacancyId:
      data.targetVacancyId !== undefined && data.targetVacancyId !== null
        ? String(data.targetVacancyId)
        : undefined,
    targetVacancyTitle:
      typeof data.targetVacancyTitle === 'string' ? data.targetVacancyTitle : undefined,
    targetCompany: typeof data.targetCompany === 'string' ? data.targetCompany : undefined,
    sourceCvId:
      data.sourceCvId !== undefined && data.sourceCvId !== null
        ? String(data.sourceCvId)
        : undefined,
    ...(typeof data.sourceCvVersion === 'number' ? { sourceCvVersion: data.sourceCvVersion } : {}),
    ...(raw.tailored_at ? { tailoredAt: parseApiTimestamp(raw.tailored_at as string | number | null) } : {}),
    ...(raw.last_tailor_report && typeof raw.last_tailor_report === 'object'
      ? {
          lastTailorReport: (() => {
            const rep = raw.last_tailor_report as Record<string, any>;
            return {
              verified: Boolean(rep.verified ?? true),
              ...(Array.isArray(rep.unverified_claims) ? { unverifiedClaims: rep.unverified_claims } : {}),
              ...(Array.isArray(rep.dropped_unknown_ids) ? { droppedUnknownIds: rep.dropped_unknown_ids } : {}),
              ...(Array.isArray(rep.suggested_skills_to_confirm)
                ? { suggestedSkillsToConfirm: rep.suggested_skills_to_confirm }
                : {}),
              ...(typeof rep.rationale === 'string' && rep.rationale ? { rationale: rep.rationale } : {}),
              ...(typeof rep.ats_before_score === 'number' ? { atsBeforeScore: rep.ats_before_score } : {}),
              ...(typeof rep.ats_after_score === 'number' ? { atsAfterScore: rep.ats_after_score } : {}),
              ...(typeof rep.model_used === 'string' && rep.model_used ? { modelUsed: rep.model_used } : {}),
            };
          })(),
        }
      : {}),
    version: typeof data.version === 'number' && data.version > 0 ? data.version : 1,
    headline: String(data.headline ?? ''),
    summary: String(data.summary ?? ''),
    skills: Array.isArray(data.skills) ? data.skills : [],
    hardSkills: Array.isArray(data.hardSkills) ? data.hardSkills : [],
    softSkills: Array.isArray(data.softSkills) ? data.softSkills : [],
    experiences: dedupeEntryIds(
      Array.isArray(data.experiences)
        ? data.experiences.map((item: any) => ({ ...item, highlights: item.highlights ?? [] }))
        : [],
      'exp'
    ),
    projects: dedupeEntryIds(
      Array.isArray(data.projects)
        ? data.projects.map((item: any) => ({
            ...item,
            techStack: item.techStack ?? [],
            highlights: item.highlights ?? [],
          }))
        : [],
      'proj'
    ),
    organizations: dedupeEntryIds(
      Array.isArray(data.organizations) ? data.organizations : [],
      'org'
    ),
    education: dedupeEntryIds(
      Array.isArray(data.education) ? data.education : [],
      'edu'
    ),
    certifications: dedupeEntryIds(
      Array.isArray(data.certifications) ? data.certifications : [],
      'cert'
    ),
    isReadOnly: Boolean(data.isReadOnly),
    ...(typeof raw.is_vacancy_active === 'boolean'
      ? { isVacancyActive: raw.is_vacancy_active }
      : {}),
    updatedAt: parseApiTimestamp((raw.updated_at ?? raw.created_at) as string | number | null),
  };
}

export function mapApiEntitlements(raw: unknown): CvEntitlements {
  const data = raw && typeof raw === 'object' ? camelize<Record<string, any>>(raw) : {};
  const allowed = Array.isArray(data.allowedTemplates)
    ? data.allowedTemplates.map(normalizeTemplateId)
    : (['classic_ats'] as CvTemplateId[]);
  return {
    effectivePlanSlug: String(data.effectivePlanSlug ?? 'free'),
    isPro: Boolean(data.isPro),
    maxBaseCvs: typeof data.maxBaseCvs === 'number' && data.maxBaseCvs > 0 ? data.maxBaseCvs : 1,
    allowedTemplates: allowed.length > 0 ? allowed : ['classic_ats'],
    multiCvMatching: Boolean(data.multiCvMatching),
    maxContextTokens:
      typeof data.maxContextTokens === 'number' ? data.maxContextTokens : 16000,
  };
}

export function mapApiCvDocumentList(raw: Record<string, unknown>): CvDocumentListResult {
  const docs = Array.isArray(raw.documents)
    ? raw.documents.map((d) => mapApiCvDocument(d as Record<string, unknown>))
    : [];
  const coverage: RoleCoverageEntry[] = Array.isArray(raw.role_coverage)
    ? raw.role_coverage.map((entry: any) => ({
        role: String(entry?.role ?? ''),
        source: entry?.source === 'cv' ? 'cv' : 'exploration',
        coveredByCvId:
          entry?.covered_by_cv_id !== undefined && entry?.covered_by_cv_id !== null
            ? String(entry.covered_by_cv_id)
            : undefined,
        coveredByTitle:
          typeof entry?.covered_by_title === 'string' ? entry.covered_by_title : undefined,
        isFallback: Boolean(entry?.is_fallback),
      }))
    : [];

  return {
    documents: docs,
    entitlements: mapApiEntitlements(raw.entitlements),
    activeBaseCount: Number(raw.active_base_count ?? 0),
    activeTailoredCount: Number(raw.active_tailored_count ?? 0),
    roleCoverage: coverage,
    effectiveDiscoveryRoles: Array.isArray(raw.effective_discovery_roles)
      ? raw.effective_discovery_roles.filter((r): r is string => typeof r === 'string')
      : [],
  };
}

export function mapApiCvSnapshot(raw: Record<string, unknown>): CvSnapshot {
  const data = camelize<Record<string, any>>(raw);
  const snap = (data.snapshot && typeof data.snapshot === 'object' ? data.snapshot : {}) as Record<string, any>;
  const contact = (snap.contact && typeof snap.contact === 'object' ? snap.contact : {}) as Partial<ContactInfo>;
  return {
    id: String(data.id ?? ''),
    cvDocumentId:
      data.cvDocumentId !== undefined && data.cvDocumentId !== null
        ? String(data.cvDocumentId)
        : undefined,
    cvVersion: Number(data.cvVersion ?? 1),
    title: String(data.title ?? ''),
    templateId: normalizeTemplateId(data.templateId),
    contentHash: String(data.contentHash ?? ''),
    snapshot: {
      fullName: String(snap.fullName ?? ''),
      location: String(snap.location ?? ''),
      contact: {
        email: contact.email ?? '',
        location: contact.location ?? snap.location ?? '',
        phone: contact.phone,
        portfolio: contact.portfolio,
        github: contact.github,
        linkedin: contact.linkedin,
      },
      title: String(snap.title ?? ''),
      targetRole: String(snap.targetRole ?? ''),
      seniority: typeof snap.seniority === 'string' ? snap.seniority : undefined,
      templateId: normalizeTemplateId(snap.templateId ?? data.templateId),
      headline: String(snap.headline ?? ''),
      summary: String(snap.summary ?? ''),
      skills: Array.isArray(snap.skills) ? snap.skills : [],
      hardSkills: Array.isArray(snap.hardSkills) ? snap.hardSkills : [],
      softSkills: Array.isArray(snap.softSkills) ? snap.softSkills : [],
      experiences: Array.isArray(snap.experiences) ? snap.experiences : [],
      projects: Array.isArray(snap.projects) ? snap.projects : [],
      organizations: Array.isArray(snap.organizations) ? snap.organizations : [],
      education: Array.isArray(snap.education) ? snap.education : [],
      certifications: Array.isArray(snap.certifications) ? snap.certifications : [],
    },
    createdAt: parseApiTimestamp(raw.created_at as string | number | null),
  };
}

export function mapCvDocumentDtoToPayload(
  dto: CreateBaseCvDto | UpdateCvDocumentDto
): Record<string, unknown> {
  const payload = snakize(dto) as Record<string, unknown>;
  if (dto.contactOverride) {
    const co: Record<string, unknown> = {};
    if (dto.contactOverride.email !== undefined) co.email = dto.contactOverride.email;
    if (dto.contactOverride.phone !== undefined) co.phone = dto.contactOverride.phone;
    if (dto.contactOverride.location !== undefined) co.location = dto.contactOverride.location;
    if (dto.contactOverride.portfolio !== undefined) co.portfolio = dto.contactOverride.portfolio;
    if (dto.contactOverride.github !== undefined) co.github = dto.contactOverride.github;
    if (dto.contactOverride.linkedin !== undefined) co.linkedin = dto.contactOverride.linkedin;
    if (dto.contactOverride.showGitHub !== undefined) co.show_github = dto.contactOverride.showGitHub;
    if (dto.contactOverride.showPortfolio !== undefined) co.show_portfolio = dto.contactOverride.showPortfolio;
    payload.contact_override = co;
  }
  return payload;
}

export function mapTailorDtoToPayload(dto: TailorCvDto): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    vacancy_id: toNumericApiId(dto.vacancyId),
  };
  if (dto.sourceCvId) {
    payload.source_cv_id = toNumericApiId(dto.sourceCvId);
  }
  if (dto.auditId) {
    const auditId = toNumericApiId(dto.auditId);
    if (auditId > 0) payload.audit_id = auditId;
  }
  if (dto.customInstructions?.trim()) {
    payload.custom_instructions = dto.customInstructions.trim();
  }
  if (dto.idempotencyKey?.trim()) {
    payload.idempotency_key = dto.idempotencyKey.trim();
  }
  return payload;
}

export function mapApiTailorOutcome(raw: Record<string, unknown>): TailorCvOutcome {
  const walletSnap = mapApiWalletSnapshot({
    subscription: (raw.subscription as Record<string, unknown> | null) ?? undefined,
    wallet: (raw.wallet as Record<string, unknown> | null) ?? undefined,
  });
  const report = (raw.report && typeof raw.report === 'object' ? raw.report : {}) as Record<string, any>;
  const costMicro = Number(raw.cost_micro_usd ?? 0);

  return {
    cvDocument: mapApiCvDocument((raw.cv_document as Record<string, unknown>) ?? {}),
    atsBefore: mapApiATSMatchToResult((raw.ats_before as Record<string, unknown>) ?? {}),
    atsAfter: mapApiATSMatchToResult((raw.ats_after as Record<string, unknown>) ?? {}),
    report: {
      verified: Boolean(report.verified ?? true),
      unverifiedClaims: Array.isArray(report.unverified_claims) ? report.unverified_claims : [],
      droppedUnknownIds: Array.isArray(report.dropped_unknown_ids) ? report.dropped_unknown_ids : [],
      suggestedSkillsToConfirm: Array.isArray(report.suggested_skills_to_confirm)
        ? report.suggested_skills_to_confirm
        : [],
      rationale: String(report.rationale ?? ''),
    },
    subscription: walletSnap.subscription,
    wallet: walletSnap.wallet,
    updated: Boolean(raw.updated),
    modelUsed: String(raw.model_used ?? ''),
    costCredits: costMicro > 0 ? Math.max(1, Math.ceil(costMicro / 1000)) : 0,
  };
}
