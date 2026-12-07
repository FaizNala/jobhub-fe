import { camelize, pickOption, snakize } from '@/services/api/api-utils';
import {
  CreateJobDto,
  EmploymentType,
  InterviewStage,
  Job,
  JobCardVariant,
  JobCategory,
  WorkplaceType,
} from './jobs.types';

const CATEGORIES = new Set<JobCategory>(['all', 'remote', 'tech', 'design', 'finance']);
const WORKPLACES = new Set<WorkplaceType>(['Remote', 'Hybrid', 'On-Site']);
const EMPLOYMENTS = new Set<EmploymentType>(['Full-time', 'Contract', 'Part-time']);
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
    salary: data.salary ?? '',
    category: pickOption(String(data.category ?? '').toLowerCase(), CATEGORIES, 'tech'),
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
  };
}

export function mapJobDtoToApiPayload(dto: Partial<CreateJobDto>): Record<string, unknown> {
  return snakize(dto) as Record<string, unknown>;
}
