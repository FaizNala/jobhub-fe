import { camelize, parseApiTimestamp, pickOption, toNumericApiId } from '@/services/api/api-utils';
import { ApiVacancy, mapApiVacancyToJob } from '@/modules/vacancies/vacancies.mapper';
import { Job } from '@/modules/vacancies/vacancies.types';
import { CreatePipelineItemDto, PipelineEmailDraft, PipelineItem, PipelineStage } from './pipeline.types';

export type ApiPipelineItem = Record<string, unknown> & {
  id?: number | string;
  vacancy_id?: number | string;
  vacancy?: ApiVacancy | null;
  updated_at?: string | number | null;
  created_at?: string | number | null;
};

const VALID_STAGES = new Set<PipelineStage>([
  'scouted',
  'shortlisted',
  'applied',
  'interviewing',
  'offered',
  'rejected',
]);

function fallbackJobFromId(vacancyId: number | string): Job {
  return {
    id: String(vacancyId ?? ''),
    title: 'Saved Role',
    company: 'Unknown',
    companyInitial: 'J',
    location: 'Remote',
    workplaceType: 'Remote',
    employmentType: 'Full-time',
    salary: '',
    category: 'tech',
    tags: [],
    cardVariant: 'default',
    interviewStages: [],
  };
}

function mapEmailDraft(raw: unknown): PipelineEmailDraft | undefined {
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

export function mapApiPipelineItem(raw: ApiPipelineItem, fallbackJob?: Job): PipelineItem {
  const data = camelize<Partial<PipelineItem> & { vacancyId?: number | string }>(raw);
  const vacancyId = raw.vacancy_id ?? data.vacancyId ?? '';
  const job = raw.vacancy
    ? mapApiVacancyToJob(raw.vacancy)
    : fallbackJob ?? fallbackJobFromId(vacancyId);
  const emailDraft = mapEmailDraft(raw.email_draft ?? data.emailDraft);

  return {
    id: String(data.id ?? ''),
    job,
    stage: pickOption(data.stage, VALID_STAGES, 'shortlisted'),
    appliedDate: data.appliedDate,
    nextInterviewDate: data.nextInterviewDate,
    notes: Array.isArray(data.notes) ? data.notes : [],
    ...(emailDraft ? { emailDraft } : {}),
    atsScore: typeof data.atsScore === 'number' ? data.atsScore : undefined,
    cvDocumentId:
      raw.cv_document_id !== undefined && raw.cv_document_id !== null
        ? String(raw.cv_document_id)
        : undefined,
    appliedCvSnapshotId:
      raw.applied_cv_snapshot_id !== undefined && raw.applied_cv_snapshot_id !== null
        ? String(raw.applied_cv_snapshot_id)
        : undefined,
    appliedAtsScore:
      typeof (raw.applied_ats_score ?? data.appliedAtsScore) === 'number'
        ? Number(raw.applied_ats_score ?? data.appliedAtsScore)
        : undefined,
    updatedAt: parseApiTimestamp(raw.updated_at ?? raw.created_at),
  };
}

export function mapCreatePipelineDtoToPayload(dto: CreatePipelineItemDto) {
  const resolvedId = toNumericApiId(dto.job.id);
  const payload: Record<string, unknown> = {
    vacancy_id: resolvedId,
    job_id: resolvedId,
    stage: dto.stage,
    notes: dto.notes,
  };
  if (dto.cvDocumentId) {
    payload.cv_document_id = toNumericApiId(dto.cvDocumentId);
  }
  return payload;
}
