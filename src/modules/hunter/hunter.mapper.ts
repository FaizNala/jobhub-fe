import {
  ApiRequestError,
  camelize,
  extractApiErrorMessage,
  parseApiTimestamp,
  pickOption,
  toNumericApiId,
} from '@/services/api/api-utils';
import { mapApiWalletSnapshot } from '@/modules/billing/billing.mapper';
import { mapApiVacancyToJob } from '@/modules/vacancies/vacancies.mapper';
import type { CvDocument } from '@/modules/cv-studio/cv.types';
import type { PipelineEmailDraft, PipelineItem } from '@/modules/pipeline/pipeline.types';
import type { Job } from '@/modules/vacancies/vacancies.types';
import type {
  HunterCvTailoredMeta,
  HunterCvUpdateMeta,
  HunterExecutionOutcome,
  HunterFocusContext,
  HunterMentionOption,
  HunterMessage,
  HunterMutatedDomain,
  HunterPipelineUpdateMeta,
  HunterRole,
  HunterSession,
  HunterStatusStep,
  SendPromptDto,
  StepStatus,
} from './hunter.types';

const ROLES = new Set<HunterRole>(['user', 'agent', 'system']);
const STEP_STATUSES = new Set<StepStatus>(['pending', 'running', 'completed', 'failed']);

export type ApiHunterSession = Record<string, unknown>;
export type ApiHunterMessage = Record<string, unknown>;

export function mapApiFocusContext(raw: unknown): HunterFocusContext | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const rawPipe = r.pipeline_item_id ?? r.pipelineItemId;
  const rawVac = r.vacancy_id ?? r.vacancyId;
  const rawCv = r.cv_document_id ?? r.cvDocumentId;
  const rawAudit = r.audit_id ?? r.auditId;
  const pipelineItemId =
    rawPipe !== undefined && rawPipe !== null && Number(rawPipe) > 0 ? String(rawPipe) : undefined;
  const vacancyId =
    rawVac !== undefined && rawVac !== null && Number(rawVac) > 0 ? String(rawVac) : undefined;
  const cvDocumentId =
    rawCv !== undefined && rawCv !== null && Number(rawCv) > 0 ? String(rawCv) : undefined;
  const auditId =
    rawAudit !== undefined && rawAudit !== null && Number(rawAudit) > 0 ? String(rawAudit) : undefined;
  const cvLabelRaw = r.cv_label ?? r.cvLabel;
  const cvLabel =
    typeof cvLabelRaw === 'string' && cvLabelRaw.trim() ? cvLabelRaw.trim() : undefined;
  const roleLabelRaw = r.role_label ?? r.roleLabel;
  const roleLabel =
    typeof roleLabelRaw === 'string' && roleLabelRaw.trim() ? roleLabelRaw.trim() : undefined;
  const rawKind = typeof r.kind === 'string' ? r.kind.trim().toLowerCase() : '';
  const hasRole = Boolean(pipelineItemId || vacancyId);
  const kind: HunterFocusContext['kind'] =
    rawKind === 'dual' || (cvDocumentId && hasRole)
      ? 'dual'
      : rawKind === 'cv' || (cvDocumentId && !hasRole)
        ? 'cv'
        : rawKind === 'pipeline' || pipelineItemId
          ? 'pipeline'
          : vacancyId
            ? 'vacancy'
            : undefined;
  if (!kind && !pipelineItemId && !vacancyId && !cvDocumentId && !auditId) return null;

  const label =
    (typeof r.label === 'string' ? r.label.trim() : '') ||
    (kind === 'cv'
      ? cvLabel || 'CV Studio Profile'
      : pipelineItemId
        ? `Tracked Role #${pipelineItemId}`
        : vacancyId
          ? `Role #${vacancyId}`
          : cvLabel || 'CV Studio Profile');

  return {
    kind,
    ...(pipelineItemId ? { pipelineItemId } : {}),
    ...(vacancyId ? { vacancyId } : {}),
    ...(cvDocumentId ? { cvDocumentId } : {}),
    ...(auditId ? { auditId } : {}),
    ...(cvLabel ? { cvLabel } : {}),
    ...(roleLabel ? { roleLabel } : {}),
    label,
  };
}

export function mapFocusContextToApiPayload(
  focus: HunterFocusContext | null | undefined,
): Record<string, unknown> | null {
  if (!focus) return null;
  const pipeId = focus.pipelineItemId ? toNumericApiId(focus.pipelineItemId) : 0;
  const vacId = focus.vacancyId ? toNumericApiId(focus.vacancyId) : 0;
  const cvId = focus.cvDocumentId ? toNumericApiId(focus.cvDocumentId) : 0;
  const auditId = focus.auditId ? toNumericApiId(focus.auditId) : 0;
  const hasRole = pipeId > 0 || vacId > 0;
  const kind =
    focus.kind ??
    (cvId > 0 && hasRole ? 'dual' : pipeId > 0 ? 'pipeline' : vacId > 0 ? 'vacancy' : 'cv');
  if (pipeId <= 0 && vacId <= 0 && cvId <= 0 && auditId <= 0 && kind !== 'cv') {
    return null;
  }
  return {
    kind,
    ...(pipeId > 0 ? { pipeline_item_id: pipeId } : {}),
    ...(vacId > 0 ? { vacancy_id: vacId } : {}),
    ...(cvId > 0 ? { cv_document_id: cvId } : {}),
    ...(auditId > 0 ? { audit_id: auditId } : {}),
    ...(focus.cvLabel?.trim() ? { cv_label: focus.cvLabel.trim() } : {}),
    ...(focus.roleLabel?.trim() ? { role_label: focus.roleLabel.trim() } : {}),
    ...(focus.label?.trim() ? { label: focus.label.trim() } : {}),
  };
}

export function mapApiHunterSession(raw: ApiHunterSession): HunterSession {
  const data = camelize<{
    id?: string | number;
    title?: string;
    lastSnippet?: string;
    jobsFoundCount?: number;
    createdAt?: string | number | null;
    updatedAt?: string | number | null;
  }>(raw);
  const focusContext = mapApiFocusContext(raw.focus_context ?? raw.focusContext);

  return {
    id: String(data.id ?? ''),
    title: data.title?.trim() || 'New Hunt',
    createdAt: parseApiTimestamp(data.createdAt),
    updatedAt: parseApiTimestamp(data.updatedAt),
    lastSnippet: data.lastSnippet,
    jobsFoundCount: Number(data.jobsFoundCount ?? 0),
    ...(focusContext ? { focusContext } : {}),
  };
}

function mapApiHunterStep(raw: Record<string, unknown>): HunterStatusStep {
  const data = camelize<{
    id?: string;
    label?: string;
    status?: string;
    timestamp?: number | string | null;
  }>(raw);

  const meta =
    raw.meta && typeof raw.meta === 'object' && !Array.isArray(raw.meta)
      ? (raw.meta as Record<string, unknown>)
      : undefined;

  return {
    id: String(data.id ?? ''),
    label: data.label ?? '',
    status: pickOption(data.status, STEP_STATUSES, 'completed'),
    timestamp:
      typeof data.timestamp === 'number' && Number.isFinite(data.timestamp)
        ? data.timestamp
        : parseApiTimestamp(data.timestamp),
    ...(meta ? { meta } : {}),
  };
}

export function extractCvUpdateFromSteps(steps?: HunterStatusStep[]): HunterCvUpdateMeta | null {
  if (!steps || steps.length === 0) return null;
  let found = false;
  let mode: 'merge' | 'replace' = 'merge';
  let fullName: string | undefined;
  let headline: string | undefined;
  let cvDocumentId: string | undefined;
  const summaryItems: string[] = [];
  const seen = new Set<string>();

  for (const step of steps) {
    const meta = step?.meta;
    if (!meta || meta.type !== 'cv_updated') continue;
    found = true;

    const rawItems = Array.isArray(meta.summary_items)
      ? meta.summary_items
      : Array.isArray(meta.summaryItems)
        ? meta.summaryItems
        : [];
    for (const item of rawItems) {
      if (typeof item !== 'string') continue;
      const trimmed = item.trim();
      const key = trimmed.toLowerCase();
      if (!trimmed || seen.has(key)) continue;
      seen.add(key);
      summaryItems.push(trimmed);
    }

    const nextFullName =
      typeof meta.full_name === 'string'
        ? meta.full_name
        : typeof meta.fullName === 'string'
          ? meta.fullName
          : undefined;
    if (nextFullName) fullName = nextFullName;
    if (typeof meta.headline === 'string') headline = meta.headline;
    mode = meta.mode === 'replace' ? 'replace' : 'merge';

    const rawDocId = meta.cv_document_id ?? meta.cvDocumentId;
    if (rawDocId !== undefined && rawDocId !== null && Number(rawDocId) > 0) {
      cvDocumentId = String(rawDocId);
    }
  }

  if (!found) return null;
  return {
    type: 'cv_updated',
    ...(cvDocumentId ? { cvDocumentId } : {}),
    mode,
    fullName,
    headline,
    summaryItems,
  };
}

export function extractCvTailoredUpdatesFromSteps(
  steps?: HunterStatusStep[]
): HunterCvTailoredMeta[] {
  if (!steps || steps.length === 0) return [];
  const results: HunterCvTailoredMeta[] = [];

  for (const step of steps) {
    const meta = step?.meta;
    if (!meta || meta.type !== 'cv_tailored') continue;

    const rawDocId = meta.cv_document_id ?? meta.cvDocumentId;
    const cvDocumentId =
      rawDocId !== undefined && rawDocId !== null && Number(rawDocId) > 0
        ? String(rawDocId)
        : '';
    if (!cvDocumentId) continue;

    const rawVacId = meta.vacancy_id ?? meta.vacancyId;
    const vacancyId =
      rawVacId !== undefined && rawVacId !== null && Number(rawVacId) > 0
        ? String(rawVacId)
        : '';
    const title =
      typeof meta.vacancy_title === 'string'
        ? meta.vacancy_title
        : typeof meta.title === 'string'
          ? meta.title
          : undefined;
    const company = typeof meta.company === 'string' ? meta.company : undefined;
    const atsBeforeRaw = meta.ats_before ?? meta.atsBefore;
    const atsAfterRaw = meta.ats_after ?? meta.atsAfter;
    const atsBefore =
      typeof atsBeforeRaw === 'number' && Number.isFinite(atsBeforeRaw) ? atsBeforeRaw : undefined;
    const atsAfter =
      typeof atsAfterRaw === 'number' && Number.isFinite(atsAfterRaw) ? atsAfterRaw : undefined;
    const rawSuggested = Array.isArray(meta.suggested_skills_to_confirm)
      ? meta.suggested_skills_to_confirm
      : Array.isArray(meta.suggestedSkillsToConfirm)
        ? meta.suggestedSkillsToConfirm
        : [];
    const suggestedSkillsToConfirm = rawSuggested.filter(
      (item): item is string => typeof item === 'string' && item.trim().length > 0
    );
    const rawUnverified = Array.isArray(meta.unverified_claims)
      ? meta.unverified_claims
      : Array.isArray(meta.unverifiedClaims)
        ? meta.unverifiedClaims
        : [];
    const unverifiedClaims = rawUnverified.filter(
      (item): item is string => typeof item === 'string' && item.trim().length > 0
    );

    results.push({
      type: 'cv_tailored',
      cvDocumentId,
      vacancyId,
      title,
      company,
      atsBefore,
      atsAfter,
      verified: meta.verified !== false,
      updatedExisting: Boolean(meta.updated_existing ?? meta.updatedExisting),
      suggestedSkillsToConfirm,
      unverifiedClaims,
    });
  }

  return results;
}

export function isPreferencesOnlyCvUpdate(meta: HunterCvUpdateMeta): boolean {
  return (
    meta.summaryItems.length > 0 &&
    meta.summaryItems.every((item) => item.toLowerCase().includes('preference'))
  );
}

function mapStepEmailDraft(raw: unknown): PipelineEmailDraft | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const to = typeof r.to === 'string' ? r.to.trim() : '';
  const subject = typeof r.subject === 'string' ? r.subject.trim() : '';
  const body = typeof r.body === 'string' ? r.body.trim() : '';
  if (!to && !subject && !body) return undefined;
  return {
    ...(to ? { to } : {}),
    ...(subject ? { subject } : {}),
    ...(body ? { body } : {}),
  };
}

export function extractPipelineUpdatesFromSteps(
  steps?: HunterStatusStep[]
): HunterPipelineUpdateMeta[] {
  if (!steps || steps.length === 0) return [];
  const results: HunterPipelineUpdateMeta[] = [];

  for (const step of steps) {
    const meta = step?.meta;
    if (!meta || meta.type !== 'pipeline_updated') continue;

    const rawItems = Array.isArray(meta.summary_items)
      ? meta.summary_items
      : Array.isArray(meta.summaryItems)
        ? meta.summaryItems
        : [];
    const summaryItems = rawItems.filter(
      (item): item is string => typeof item === 'string' && item.trim().length > 0
    );
    const emailDraft = mapStepEmailDraft(meta.email_draft ?? meta.emailDraft);

    results.push({
      type: 'pipeline_updated',
      action:
        meta.action === 'added'
          ? 'added'
          : meta.action === 'removed'
            ? 'removed'
            : 'updated',
      pipelineItemId: String(meta.pipeline_item_id ?? meta.pipelineItemId ?? ''),
      vacancyId: String(meta.vacancy_id ?? meta.vacancyId ?? ''),
      title: typeof meta.title === 'string' ? meta.title : undefined,
      company: typeof meta.company === 'string' ? meta.company : undefined,
      stage: typeof meta.stage === 'string' ? meta.stage : 'shortlisted',
      summaryItems,
      ...(emailDraft ? { emailDraft } : {}),
    });
  }

  return results;
}

export function mapApiHunterMessage(raw: ApiHunterMessage): HunterMessage {
  const rawSteps = Array.isArray(raw.steps) ? raw.steps : [];
  const rawJobs = Array.isArray(raw.jobs) ? raw.jobs : [];
  const rawPrompts = Array.isArray(raw.suggested_prompts)
    ? raw.suggested_prompts
    : Array.isArray(raw.suggestedPrompts)
      ? raw.suggestedPrompts
      : [];
  const rawCtx = raw.context_meta ?? raw.contextMeta;
  const ctxRecord =
    rawCtx && typeof rawCtx === 'object' && !Array.isArray(rawCtx)
      ? (rawCtx as Record<string, unknown>)
      : null;
  const attachmentName =
    ctxRecord && typeof ctxRecord.attachment_name === 'string' && ctxRecord.attachment_name.trim()
      ? ctxRecord.attachment_name.trim()
      : ctxRecord && typeof ctxRecord.attachmentName === 'string' && ctxRecord.attachmentName.trim()
        ? ctxRecord.attachmentName.trim()
        : undefined;
  const focusContext = ctxRecord ? mapApiFocusContext(ctxRecord.focus) : null;

  return {
    id: String(raw.id ?? ''),
    role: pickOption(raw.role, ROLES, 'agent'),
    content: typeof raw.content === 'string' ? raw.content : '',
    timestamp: parseApiTimestamp(
      (raw.created_at as string | number | null) ?? (raw.timestamp as string | number | null)
    ),
    steps: rawSteps.map((s) => mapApiHunterStep((s ?? {}) as Record<string, unknown>)),
    jobs: rawJobs.map((j) => mapApiVacancyToJob((j ?? {}) as Record<string, unknown>)),
    suggestedPrompts: rawPrompts.filter((p): p is string => typeof p === 'string' && p.length > 0),
    ...(attachmentName ? { attachmentName } : {}),
    ...(focusContext ? { focusContext } : {}),
  };
}

export function mapApiHunterJobsPayload(raw: unknown): ReturnType<typeof mapApiVacancyToJob>[] {
  if (!raw || typeof raw !== 'object') return [];
  const record = raw as { jobs?: unknown };
  if (!Array.isArray(record.jobs)) return [];
  return record.jobs.map((j) => mapApiVacancyToJob((j ?? {}) as Record<string, unknown>));
}

export function mapApiHunterStepPayload(raw: unknown): HunterStatusStep {
  return mapApiHunterStep((raw ?? {}) as Record<string, unknown>);
}

export function mapApiHunterExecutionOutcome(
  raw: Record<string, unknown>
): HunterExecutionOutcome {
  const msgRaw = (raw.message ?? raw) as ApiHunterMessage;
  const snapshot = mapApiWalletSnapshot({
    subscription: raw.subscription,
    wallet: raw.wallet,
  });

  const rawMutated = Array.isArray(raw.mutated) ? raw.mutated : [];
  const mutated = rawMutated.filter(
    (d): d is HunterMutatedDomain =>
      d === 'cv' || d === 'pipeline' || d === 'vacancies'
  );

  return {
    message: mapApiHunterMessage(msgRaw),
    session: raw.session ? mapApiHunterSession(raw.session as ApiHunterSession) : undefined,
    subscription: snapshot.subscription,
    wallet: snapshot.wallet,
    ...(mutated.length > 0 ? { mutated } : {}),
  };
}

export function mapSendPromptDtoToPayload(dto: SendPromptDto): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    prompt: dto.prompt.trim(),
  };
  if (dto.sessionId) {
    const numId = toNumericApiId(dto.sessionId);
    if (numId > 0) {
      payload.session_id = numId;
    }
  }
  if (dto.idempotencyKey?.trim()) {
    payload.idempotency_key = dto.idempotencyKey.trim();
  }
  if (dto.pipelineItemId) {
    const numPipe = toNumericApiId(dto.pipelineItemId);
    if (numPipe > 0) {
      payload.pipeline_item_id = numPipe;
    }
  }
  if (dto.vacancyId) {
    const numVac = toNumericApiId(dto.vacancyId);
    if (numVac > 0) {
      payload.vacancy_id = numVac;
    }
  }
  if (dto.cvDocumentId) {
    const numCv = toNumericApiId(dto.cvDocumentId);
    if (numCv > 0) {
      payload.cv_document_id = numCv;
    }
  }
  if (dto.auditId) {
    const numAudit = toNumericApiId(dto.auditId);
    if (numAudit > 0) {
      payload.audit_id = numAudit;
    }
  }
  return payload;
}

export interface ParsedSSEFrame {
  event: string;
  data: string;
}

export function parseSSEBuffer(chunked: string): { frames: ParsedSSEFrame[]; rest: string } {
  const normalized = chunked.replace(/\r\n/g, '\n');
  const parts = normalized.split('\n\n');
  const rest = parts.pop() ?? '';
  const frames: ParsedSSEFrame[] = [];

  for (const part of parts) {
    if (!part.trim()) continue;
    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of part.split('\n')) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim() || 'message';
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }

    if (dataLines.length > 0) {
      frames.push({ event: eventName, data: dataLines.join('\n') });
    }
  }

  return { frames, rest };
}

export function getLatestSuggestedPrompts(
  messages: HunterMessage[],
  isHunting: boolean,
): string[] {
  if (isHunting || messages.length === 0) return [];
  const last = messages[messages.length - 1];
  if (last.role !== 'agent' || last.isStreaming) return [];
  return last.suggestedPrompts && last.suggestedPrompts.length > 0 ? last.suggestedPrompts : [];
}

function isPlanStep(step: HunterStatusStep): boolean {
  return step.id === 'step-plan' || step.label.trim().toLowerCase().startsWith('planned');
}

export function isTrivialPlanOnlySteps(steps?: HunterStatusStep[]): boolean {
  if (!steps || steps.length === 0) return true;
  if (steps.length !== 1) return false;
  const only = steps[0];
  return !only.meta && only.status === 'completed' && isPlanStep(only);
}

export function getStatusTickerSummary(
  steps: HunterStatusStep[],
  isHunting: boolean,
): string {
  if (steps.length === 0) {
    return isHunting ? 'Thinking...' : 'Done';
  }
  if (isHunting) {
    for (let i = steps.length - 1; i >= 0; i--) {
      if (steps[i].status === 'running' && steps[i].label.trim()) {
        return steps[i].label.trim();
      }
    }
    const lastLabel = steps[steps.length - 1]?.label?.trim();
    return lastLabel || 'Thinking...';
  }

  const meaningful = steps.filter((s) => !isPlanStep(s) || Boolean(s.meta));
  const target = meaningful.length > 0 ? meaningful : steps;
  const completedCount = target.filter((s) => s.status === 'completed').length;
  const failedCount = target.filter((s) => s.status === 'failed').length;

  if (failedCount > 0 && completedCount === 0) {
    if (target.length === 1) {
      return target[0].label.trim() || 'Action could not complete';
    }
    return `${failedCount} actions failed`;
  }
  if (failedCount > 0 && completedCount > 0) {
    return `${completedCount} completed · ${failedCount} failed`;
  }
  if (target.length === 1) {
    return target[0].label.trim() || '1 action completed';
  }
  return `${target.length} actions completed`;
}

export function extractMentionQuery(text: string): {
  active: boolean;
  query: string;
  startIndex: number;
} {
  const match = text.match(/(?:^|\s)@([^\s@]*)$/);
  if (!match || match.index === undefined) {
    return { active: false, query: '', startIndex: -1 };
  }
  const atOffset = match[0].indexOf('@');
  return {
    active: true,
    query: match[1] ?? '',
    startIndex: match.index + atOffset,
  };
}

export function stripMentionToken(text: string, startIndex: number): string {
  if (startIndex < 0 || startIndex > text.length) return text;
  const before = text.slice(0, startIndex).replace(/[ \t]+$/, '');
  return before ? `${before} ` : '';
}

export function buildHunterMentionOptions(
  query: string,
  pipelineItems: PipelineItem[],
  jobs: Job[],
  cvDocuments: CvDocument[] = [],
): HunterMentionOption[] {
  const needle = query.trim().toLowerCase();
  const options: HunterMentionOption[] = [];

  const matches = (label: string, subtitle: string, badge?: string) => {
    if (!needle) return true;
    return `${label} ${subtitle} ${badge ?? ''}`.toLowerCase().includes(needle);
  };

  if (cvDocuments.length > 0) {
    for (const cv of cvDocuments) {
      const label = cv.title || cv.targetRole || 'CV Document';
      const subtitle =
        cv.kind === 'tailored'
          ? cv.targetCompany
            ? `Tailored for ${cv.targetCompany}`
            : 'Tailored CV'
          : cv.isPrimary
            ? `Primary Role CV${cv.targetRole ? ` · ${cv.targetRole}` : ''}`
            : cv.targetRole || 'Role CV';
      const badge = cv.kind === 'tailored' ? 'TAILORED' : cv.isPrimary ? 'PRIMARY' : 'CV';
      if (matches(label, subtitle, badge)) {
        options.push({
          id: `cv-${cv.id}`,
          kind: 'cv',
          label,
          subtitle,
          badge,
          cvDocumentId: cv.id,
        });
      }
      if (options.length >= 10) return options;
    }
  } else if (matches('CV Studio Profile', 'Your current resume, skills, and preferences', 'CV')) {
    options.push({
      id: 'cv-studio-profile',
      kind: 'cv',
      label: 'CV Studio Profile',
      subtitle: 'Resume, skills, experience & preferences',
      badge: 'CV',
    });
  }

  const trackedVacancyIds = new Set<string>();
  for (const item of pipelineItems) {
    trackedVacancyIds.add(item.job.id);
    const label = `${item.job.title} @ ${item.job.company}`;
    const subtitle = [item.job.location, item.atsScore ? `ATS ${item.atsScore}%` : '']
      .filter(Boolean)
      .join(' · ');
    const badge = item.stage.toUpperCase();
    if (matches(label, subtitle, badge)) {
      options.push({
        id: `pipeline-${item.id}`,
        kind: 'pipeline',
        label,
        subtitle: subtitle || 'Saved in Tracker',
        badge,
        pipelineItemId: item.id,
        vacancyId: item.job.id,
      });
    }
    if (options.length >= 10) return options;
  }

  for (const job of jobs) {
    if (trackedVacancyIds.has(job.id)) continue;
    const label = `${job.title} @ ${job.company}`;
    const subtitle = [job.location, job.salary].filter(Boolean).join(' · ');
    if (matches(label, subtitle, job.workplaceType)) {
      options.push({
        id: `vacancy-${job.id}`,
        kind: 'vacancy',
        label,
        subtitle: subtitle || job.workplaceType,
        badge: 'JOB',
        vacancyId: job.id,
      });
    }
    if (options.length >= 10) break;
  }

  return options;
}

export function parseUserMessageDisplay(
  content: string,
  meta?: { attachmentName?: string; focusContext?: HunterFocusContext | null },
): {
  attachedPdfName: string | null;
  focusedRoleLabel: string | null;
  focusedCvLabel: string | null;
  bodyText: string;
} {
  let remaining = content;
  let attachedPdfName: string | null = meta?.attachmentName?.trim() || null;
  const focus = meta?.focusContext;
  const hasRoleFocus = Boolean(focus?.pipelineItemId || focus?.vacancyId);
  let focusedCvLabel: string | null =
    focus?.cvLabel?.trim() ||
    (focus?.kind === 'cv' ? focus.label?.trim() || null : null);
  let focusedRoleLabel: string | null =
    hasRoleFocus && focus?.label?.trim()
      ? focus.roleLabel?.trim()
        ? focus.roleLabel.trim()
        : focus.kind === 'dual' && focusedCvLabel && focus.label.includes(' · ')
          ? focus.label.split(' · ').slice(1).join(' · ').trim() || focus.label.trim()
          : focus.label.trim()
      : null;

  for (let i = 0; i < 3; i++) {
    const pdfMatch = remaining.match(/^\[Attached PDF:\s*([^\]]+)\](?:\r?\n)?([\s\S]*)$/);
    if (pdfMatch) {
      if (attachedPdfName === null) {
        attachedPdfName = pdfMatch[1].trim() || 'resume.pdf';
      }
      remaining = pdfMatch[2];
      continue;
    }

    const cvMatch = remaining.match(/^\[Focused CV:\s*([^\]]+)\](?:\r?\n)?([\s\S]*)$/);
    if (cvMatch) {
      if (focusedCvLabel === null) {
        focusedCvLabel = cvMatch[1].split('|')[0]?.trim() || 'Focused CV';
      }
      remaining = cvMatch[2];
      continue;
    }

    const focusMatch = remaining.match(/^\[Focused(?: Tracked)? Role:\s*([^\]]+)\](?:\r?\n)?([\s\S]*)$/);
    if (focusMatch) {
      if (focusedRoleLabel === null) {
        const rawLabel = focusMatch[1].split('|')[0]?.trim();
        focusedRoleLabel = rawLabel || 'Focused Role';
      }
      remaining = focusMatch[2];
      continue;
    }
    break;
  }

  return {
    attachedPdfName,
    focusedRoleLabel,
    focusedCvLabel,
    bodyText: remaining.trim(),
  };
}

export function formatHunterErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiRequestError) {
    if (err.status === 402) {
      return 'Not enough credits to run Hunter. No charge made.';
    }
    if (err.status === 404 || err.status === 503) {
      return 'Hunter is unavailable right now. Your credits are safe.';
    }
    if (err.status === 409) {
      return 'Hunter is already working on a request. Try again shortly.';
    }
    if (err.status === 0 || err.status === 429 || err.status >= 500) {
      return "Couldn't finish hunting right now. No credits were used.";
    }
  }

  const raw = extractApiErrorMessage(err, '');
  if (!raw || /^(not found|api request failed|internal server error|bad gateway)$/i.test(raw.trim())) {
    return fallback;
  }
  return raw;
}

export function resolveRefreshedActiveSessionId(params: {
  sessions: HunterSession[];
  preferredId?: string;
  activeSessionId: string;
  hasDraftSession: boolean;
}): string | null {
  const { sessions, preferredId, activeSessionId, hasDraftSession } = params;
  const currentTarget = preferredId || activeSessionId;
  if (!currentTarget || hasDraftSession) {
    return null;
  }
  if (sessions.length > 0 && !sessions.some((s) => s.id === currentTarget)) {
    return sessions[0].id;
  }
  return null;
}

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/**
 * Formats a concise, deterministic timestamp so duplicate-titled sessions
 * in the Hunter history list are easy to tell apart at a glance.
 */
export function formatHunterSessionTime(
  timestampMs: number,
  nowMs = Date.now(),
): string {
  if (!timestampMs || timestampMs <= 0) return '';
  const date = new Date(timestampMs);
  const now = new Date(nowMs);
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const yesterdayMs = startOfToday.getTime() - 86_400_000;

  if (timestampMs >= yesterdayMs) {
    const hh = String(date.getHours()).padStart(2, '0');
    const mm = String(date.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  const base = `${SHORT_MONTHS[date.getMonth()]} ${date.getDate()}`;
  return date.getFullYear() === now.getFullYear() ? base : `${base}, ${date.getFullYear()}`;
}
