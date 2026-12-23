export type JobCategory =
  | 'all'
  | 'remote'
  | 'tech'
  | 'product'
  | 'design'
  | 'marketing'
  | 'sales'
  | 'finance'
  | 'operations'
  | 'general';

export type WorkplaceType = 'Remote' | 'Hybrid' | 'On-Site';
export type EmploymentType = 'Full-time' | 'Contract' | 'Part-time' | 'Internship';
export type JobCardVariant = 'default' | 'uber' | 'amazon' | 'spotify' | 'google';

export interface InterviewStage {
  stageNumber: number;
  title: string;
  description: string;
  duration?: string;
  colorVariant: 'purple' | 'coral' | 'yellow' | 'lime';
}

export interface VacancyMatchMeta {
  score: number;
  matchedCvId?: string;
  matchedCvTitle?: string;
  matchedCvRole?: string;
  isFallback: boolean;
  matchedSkills?: string[];
}

export interface Job {
  id: string;
  title: string;
  company: string;
  companyInitial: string;
  location: string;
  workplaceType: WorkplaceType;
  employmentType: EmploymentType;
  salary: string;
  category: JobCategory;
  tags: string[];
  cardVariant: JobCardVariant;
  brandColor?: string;
  isFeatured?: boolean;
  interviewStages: InterviewStage[];
  description?: string;
  requirements?: string[];
  postedAt?: string;
  rawUrl?: string;
  countryCode?: string;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  salaryPeriod?: 'monthly' | 'yearly' | 'hourly';
  applyEmail?: string;
  matchMeta?: VacancyMatchMeta;
}

// Request & Query DTOs
export interface GetJobsQuery {
  category?: JobCategory;
  search?: string;
  country?: string;
  workplaceType?: WorkplaceType;
  cvDocumentId?: string;
  limit?: number;
  offset?: number;
}

export interface DailyDeckCvSummary {
  id: string;
  title: string;
  targetRole: string;
  isPrimary: boolean;
  matchedCount: number;
}

export interface DailyDeckQuota {
  limit: number;
  usedToday: number;
  remainingToday: number;
  resetsAt: string;
}

export interface DailyDeckResult {
  items: Job[];
  activeCvs: DailyDeckCvSummary[];
  multiCvEnabled: boolean;
  quota?: DailyDeckQuota;
}

export type CreateJobDto = Omit<Job, 'id'>;
export type UpdateJobDto = Partial<CreateJobDto>;
