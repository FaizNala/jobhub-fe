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
import type { PipelineEmailDraft, PipelineItem } from '@/modules/pipeline/pipeline.types';
import type { Job } from '@/modules/vacancies/vacancies.types';
import type {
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
  const pipelineItemId =
    rawPipe !== undefined && rawPipe !== null && Number(rawPipe) > 0 ? String(rawPipe) : undefined;
  const vacancyId =
    rawVac !== undefined && rawVac !== null && Number(rawVac) > 0 ? String(rawVac) : undefined;
  const rawKind = typeof r.kind === 'string' ? r.kind.trim().toLowerCase() : '';
  const kind: HunterFocusContext['kind'] =
    rawKind === 'cv'
      ? 'cv'
      : rawKind === 'pipeline' || pipelineItemId
        ? 'pipeline'
        : vacancyId
          ? 'vacancy'
          : undefined;
  if (!kind && !pipelineItemId && !vacancyId) return null;

  const label =
    (typeof r.label === 'string' ? r.label.trim() : '') ||
    (kind === 'cv'
      ? 'CV Studio Profile'
      : pipelineItemId
        ? `Tracked Role #${pipelineItemId}`
        : `Role #${vacancyId}`);

  return {
    kind,
    ...(pipelineItemId ? { pipelineItemId } : {}),
    ...(vacancyId ? { vacancyId } : {}),
    label,
  };
}

export function mapFocusContextToApiPayload(
  focus: HunterFocusContext | null | undefined,
): Record<string, unknown> | null {
  if (!focus) return null;
  const pipeId = focus.pipelineItemId ? toNumericApiId(focus.pipelineItemId) : 0;
  const vacId = focus.vacancyId ? toNumericApiId(focus.vacancyId) : 0;
  const kind = focus.kind ?? (pipeId > 0 ? 'pipeline' : vacId > 0 ? 'vacancy' : 'cv');
  if (pipeId <= 0 && vacId <= 0 && kind !== 'cv') {
    return null;
  }
  return {
    kind,
    ...(pipeId > 0 ? { pipeline_item_id: pipeId } : {}),
    ...(vacId > 0 ? { vacancy_id: vacId } : {}),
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
  for (let i = steps.length - 1; i >= 0; i--) {
    const meta = steps[i]?.meta;
    if (!meta || meta.type !== 'cv_updated') continue;

    const rawItems = Array.isArray(meta.summary_items)
      ? meta.summary_items
      : Array.isArray(meta.summaryItems)
        ? meta.summaryItems
        : [];
    const summaryItems = rawItems.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
    const fullName =
      typeof meta.full_name === 'string'
        ? meta.full_name
        : typeof meta.fullName === 'string'
          ? meta.fullName
          : undefined;
    const headline = typeof meta.headline === 'string' ? meta.headline : undefined;
    const mode = meta.mode === 'replace' ? 'replace' : 'merge';

    return {
      type: 'cv_updated',
      mode,
      fullName,
      headline,
      summaryItems,
    };
  }
  return null;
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
    (d): d is HunterMutatedDomain => d === 'cv' || d === 'pipeline'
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
): HunterMentionOption[] {
  const needle = query.trim().toLowerCase();
  const options: HunterMentionOption[] = [];

  const matches = (label: string, subtitle: string, badge?: string) => {
    if (!needle) return true;
    return `${label} ${subtitle} ${badge ?? ''}`.toLowerCase().includes(needle);
  };

  if (matches('CV Studio Profile', 'Your current resume, skills, and preferences', 'CV')) {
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
    if (options.length >= 8) return options;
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
    if (options.length >= 8) break;
  }

  return options;
}

export function parseUserMessageDisplay(
  content: string,
  meta?: { attachmentName?: string; focusContext?: HunterFocusContext | null },
): {
  attachedPdfName: string | null;
  focusedRoleLabel: string | null;
  bodyText: string;
} {
  let remaining = content;
  let attachedPdfName: string | null = meta?.attachmentName?.trim() || null;
  let focusedRoleLabel: string | null = meta?.focusContext?.label?.trim() || null;

  for (let i = 0; i < 2; i++) {
    const pdfMatch = remaining.match(/^\[Attached PDF:\s*([^\]]+)\](?:\r?\n)?([\s\S]*)$/);
    if (pdfMatch) {
      if (attachedPdfName === null) {
        attachedPdfName = pdfMatch[1].trim() || 'resume.pdf';
      }
      remaining = pdfMatch[2];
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
