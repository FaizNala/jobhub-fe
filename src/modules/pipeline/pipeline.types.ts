import { Job } from '@/modules/vacancies/vacancies.types';
import type { SubscriptionView, WalletView } from '@/modules/auth/auth.types';

export type PipelineStage =
  | 'scouted'
  | 'shortlisted'
  | 'applied'
  | 'interviewing'
  | 'offered'
  | 'rejected';

export interface PipelineEmailDraft {
  to?: string;
  subject?: string;
  body?: string;
}

export interface PipelineItem {
  id: string;
  job: Job;
  stage: PipelineStage;
  appliedDate?: string;
  nextInterviewDate?: string;
  notes: string[];
  emailDraft?: PipelineEmailDraft;
  atsScore?: number; // 0 - 100
  cvDocumentId?: string;
  appliedCvSnapshotId?: string;
  appliedAtsScore?: number;
  updatedAt: number;
}

export interface PipelineStageConfig {
  id: PipelineStage;
  label: string;
  shortLabel: string;
  badgeBg: string;
  badgeText: string;
  description: string;
}

export const PIPELINE_STAGES: PipelineStageConfig[] = [
  {
    id: 'scouted',
    label: 'Scouted by AI',
    shortLabel: 'Scouted',
    badgeBg: '#E8ECDF',
    badgeText: '#121212',
    description: 'Found via autonomous Hunter agent scraping and API feeds.',
  },
  {
    id: 'shortlisted',
    label: 'Bookmarked / Shortlist',
    shortLabel: 'Shortlist',
    badgeBg: '#B8F23E',
    badgeText: '#121212',
    description: 'Saved for ATS resume tailoring and application submission.',
  },
  {
    id: 'applied',
    label: 'Application Submitted',
    shortLabel: 'Applied',
    badgeBg: '#121212',
    badgeText: '#FFFFFF',
    description: 'Application delivered via Greenhouse, Lever, or safe web connector.',
  },
  {
    id: 'interviewing',
    label: 'Interview In Progress',
    shortLabel: 'Interview',
    badgeBg: '#B8F23E',
    badgeText: '#121212',
    description: 'Active screening, technical system design, or behavioral loop.',
  },
  {
    id: 'offered',
    label: 'Formal Offer Received',
    shortLabel: 'Offer',
    badgeBg: '#B8F23E',
    badgeText: '#121212',
    description: 'Compensation negotiation and background check review.',
  },
];

export type PipelineSortOption = 'updated' | 'score' | 'interview';
export type PipelineWorkplaceFilter = 'all' | 'Remote' | 'Hybrid' | 'On-Site';

// Pipeline Gateway DTOs
export interface GetPipelineQuery {
  stage?: PipelineStage | 'all';
}

export interface CreatePipelineItemDto {
  job: Job;
  stage?: PipelineStage;
  cvDocumentId?: string;
  notes?: string[];
}

export interface UpdatePipelineStageDto {
  stage: PipelineStage;
  cv_document_id?: number;
}

export interface AddPipelineNoteDto {
  note: string;
}

export interface UpdatePipelineDraftDto {
  to?: string;
  subject?: string;
  body?: string;
}

export interface GeneratePipelineDraftDto {
  cvDocumentId?: string;
  idempotencyKey?: string;
}

export interface GeneratePipelineDraftOutcome {
  item: PipelineItem;
  subscription?: SubscriptionView;
  wallet?: WalletView;
  modelUsed: string;
  costCredits: number;
}
