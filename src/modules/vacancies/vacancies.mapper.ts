import { camelize, pickOption, snakize } from '@/services/api/api-utils';
import {
  CreateJobDto,
  EmploymentType,
  InterviewStage,
  Job,
  JobCardVariant,
  JobCategory,
  WorkplaceType,
} from './vacancies.types';

const CATEGORIES = new Set<JobCategory>([
  'all',
  'remote',
  'tech',
  'product',
  'design',
  'marketing',
  'sales',
  'finance',
  'operations',
  'general',
]);
const WORKPLACES = new Set<WorkplaceType>(['Remote', 'Hybrid', 'On-Site']);
const EMPLOYMENTS = new Set<EmploymentType>(['Full-time', 'Contract', 'Part-time', 'Internship']);
const SALARY_PERIODS = new Set<'monthly' | 'yearly' | 'hourly'>(['monthly', 'yearly', 'hourly']);
const CARD_VARIANTS = new Set<JobCardVariant>(['default', 'uber', 'amazon', 'spotify', 'google']);
const STAGE_COLORS = new Set<InterviewStage['colorVariant']>(['purple', 'coral', 'yellow', 'lime']);

export type ApiVacancy = Record<string, unknown>;

export function mapApiVacancyToJob(raw: ApiVacancy): Job {
  const data = camelize<Partial<Job>>(raw);
  const company = data.company || 'Unknown';
  const companyInitial =
    data.companyInitial?.trim() || company.charAt(0).toUpperCase() || 'J';

  return {
    id: String(data.id ?? ''),
    title: data.title ?? '',
    company,
    companyInitial,
    location: data.location ?? '',
    workplaceType: pickOption(data.workplaceType, WORKPLACES, 'Remote'),
    employmentType: pickOption(data.employmentType, EMPLOYMENTS, 'Full-time'),
    salary: sanitizeSalaryDisplay(data.salary),
    category: pickOption(String(data.category ?? '').toLowerCase(), CATEGORIES, 'general'),
    tags: Array.isArray(data.tags) ? data.tags : [],
    cardVariant: pickOption(data.cardVariant, CARD_VARIANTS, 'default'),
    brandColor: data.brandColor,
    isFeatured: Boolean(data.isFeatured),
    interviewStages: Array.isArray(data.interviewStages)
      ? data.interviewStages.map((stage) => ({
          stageNumber: stage.stageNumber,
          title: stage.title,
          description: stage.description,
          duration: stage.duration,
          colorVariant: pickOption(stage.colorVariant, STAGE_COLORS, 'lime'),
        }))
      : [],
    description: data.description,
    requirements: Array.isArray(data.requirements) ? data.requirements : undefined,
    postedAt: data.postedAt,
    rawUrl: sanitizeHttpUrl(data.rawUrl),
    countryCode: typeof data.countryCode === 'string' && data.countryCode.trim() ? data.countryCode.trim().toUpperCase() : undefined,
    salaryMin: typeof data.salaryMin === 'number' && Number.isFinite(data.salaryMin) ? data.salaryMin : undefined,
    salaryMax: typeof data.salaryMax === 'number' && Number.isFinite(data.salaryMax) ? data.salaryMax : undefined,
    salaryCurrency: typeof data.salaryCurrency === 'string' && data.salaryCurrency.trim() ? data.salaryCurrency.trim().toUpperCase() : undefined,
    salaryPeriod: typeof data.salaryPeriod === 'string' && SALARY_PERIODS.has(data.salaryPeriod as any)
      ? (data.salaryPeriod as 'monthly' | 'yearly' | 'hourly')
      : undefined,
    applyEmail: typeof data.applyEmail === 'string' && data.applyEmail.trim() ? data.applyEmail.trim() : undefined,
    matchMeta: mapVacancyMatchMeta(raw.match_meta ?? (data as any).matchMeta),
  };
}

function mapVacancyMatchMeta(raw: unknown): Job['matchMeta'] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const r = raw as Record<string, unknown>;
  const score = typeof r.score === 'number' && Number.isFinite(r.score) ? r.score : 0;
  const matchedCvIdRaw = r.matched_cv_id ?? r.matchedCvId;
  return {
    score: Math.max(0, Math.min(100, Math.round(score))),
    matchedCvId:
      matchedCvIdRaw !== undefined && matchedCvIdRaw !== null
        ? String(matchedCvIdRaw)
        : undefined,
    matchedCvTitle:
      typeof (r.matched_cv_title ?? r.matchedCvTitle) === 'string'
        ? String(r.matched_cv_title ?? r.matchedCvTitle)
        : undefined,
    matchedCvRole:
      typeof (r.matched_cv_role ?? r.matchedCvRole) === 'string'
        ? String(r.matched_cv_role ?? r.matchedCvRole)
        : undefined,
    isFallback: Boolean(r.is_fallback ?? r.isFallback),
    matchedSkills: Array.isArray(r.matched_skills ?? r.matchedSkills)
      ? ((r.matched_skills ?? r.matchedSkills) as unknown[]).filter(
          (s): s is string => typeof s === 'string'
        )
      : undefined,
  };
}

function formatMillionIdr(digitsWithDots: string): string {
  const numeric = Number(digitsWithDots.replace(/\./g, ''));
  if (!Number.isFinite(numeric) || numeric < 1_000_000) return digitsWithDots;
  const millions = Math.round((numeric / 1_000_000) * 10) / 10;
  const label = Number.isInteger(millions) ? String(millions) : millions.toFixed(1);
  return `${label}jt`;
}

function formatCompactIdrSalary(raw: string): string {
  if (!/Rp\s*\d{1,3}(?:\.\d{3}){2,}/i.test(raw)) return raw;
  const normalizePeriod = (tail: string): string => {
    const t = tail.trim().toLowerCase();
    if (/^(?:per\s+|\/\s*)?(?:month|mo|bulan)\b/.test(t)) return '/mo';
    if (/^(?:per\s+|\/\s*)?(?:year|yr|tahun)\b/.test(t)) return '/yr';
    return tail.trim() ? ` ${tail.trim()}` : '';
  };

  const rangeMatch = raw.match(
    /Rp\s*(\d{1,3}(?:\.\d{3}){2,})\s*[-\u2013\u2014]\s*(?:Rp\s*)?(\d{1,3}(?:\.\d{3}){2,})(.*)/i,
  );
  if (rangeMatch) {
    return `Rp ${formatMillionIdr(rangeMatch[1])} - ${formatMillionIdr(rangeMatch[2])}${normalizePeriod(rangeMatch[3] ?? '')}`;
  }

  const singleMatch = raw.match(/Rp\s*(\d{1,3}(?:\.\d{3}){2,})(.*)/i);
  if (singleMatch) {
    return `Rp ${formatMillionIdr(singleMatch[1])}${normalizePeriod(singleMatch[2] ?? '')}`;
  }

  return raw;
}

function sanitizeSalaryDisplay(value: unknown): string {
  if (typeof value !== 'string') return 'Competitive';
  const trimmed = value.trim();
  if (!trimmed) return 'Competitive';
  if (/\d/.test(trimmed)) return formatCompactIdrSalary(trimmed);
  const normalized = trimmed.toLowerCase();
  if (normalized === 'competitive' || normalized === 'negotiable' || normalized === 'dirahasiakan' || normalized === 'undisclosed') {
    return trimmed;
  }
  return 'Competitive';
}

function sanitizeHttpUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : undefined;
}

export function mapJobDtoToApiPayload(dto: Partial<CreateJobDto>): Record<string, unknown> {
  return snakize(dto) as Record<string, unknown>;
}
