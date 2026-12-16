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
import type { PipelineEmailDraft } from '@/modules/pipeline/pipeline.types';
import type {
  HunterCvUpdateMeta,
  HunterExecutionOutcome,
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

export function mapApiHunterSession(raw: ApiHunterSession): HunterSession {
  const data = camelize<{
    id?: string | number;
    title?: string;
    lastSnippet?: string;
    jobsFoundCount?: number;
    createdAt?: string | number | null;
    updatedAt?: string | number | null;
  }>(raw);

  return {
    id: String(data.id ?? ''),
    title: data.title?.trim() || 'New Hunt',
    createdAt: parseApiTimestamp(data.createdAt),
    updatedAt: parseApiTimestamp(data.updatedAt),
    lastSnippet: data.lastSnippet,
    jobsFoundCount: Number(data.jobsFoundCount ?? 0),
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
      action: meta.action === 'added' ? 'added' : 'updated',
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
