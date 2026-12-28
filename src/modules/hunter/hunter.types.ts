import type { SubscriptionView, WalletView } from '@/modules/auth/auth.types';
import type { PipelineEmailDraft } from '@/modules/pipeline/pipeline.types';
import { Job } from '@/modules/vacancies/vacancies.types';

export type HunterRole = 'user' | 'agent' | 'system';

export type StepStatus = 'pending' | 'running' | 'completed' | 'failed';

export type HunterMutatedDomain = 'cv' | 'pipeline' | 'vacancies';

export interface HunterFocusContext {
  kind?: 'pipeline' | 'vacancy' | 'cv' | 'dual';
  pipelineItemId?: string;
  vacancyId?: string;
  cvDocumentId?: string;
  auditId?: string;
  cvLabel?: string;
  roleLabel?: string;
  label: string;
  subtitle?: string;
}

export interface HunterMentionOption {
  id: string;
  kind: 'cv' | 'pipeline' | 'vacancy';
  label: string;
  subtitle: string;
  badge?: string;
  pipelineItemId?: string;
  vacancyId?: string;
  cvDocumentId?: string;
}

export interface HunterAttachment {
  uri: string;
  name: string;
  mimeType?: string;
  size?: number;
  file?: File;
}

export interface HunterCvUpdateMeta {
  type: 'cv_updated';
  cvDocumentId?: string;
  mode: 'merge' | 'replace';
  fullName?: string;
  headline?: string;
  summaryItems: string[];
}

export interface HunterCvTailoredMeta {
  type: 'cv_tailored';
  cvDocumentId: string;
  vacancyId: string;
  title?: string;
  company?: string;
  atsBefore?: number;
  atsAfter?: number;
  verified: boolean;
  updatedExisting: boolean;
  suggestedSkillsToConfirm: string[];
  unverifiedClaims: string[];
}

export interface HunterPipelineUpdateMeta {
  type: 'pipeline_updated';
  action: 'added' | 'updated' | 'removed';
  pipelineItemId: string;
  vacancyId: string;
  title?: string;
  company?: string;
  stage: string;
  summaryItems: string[];
  emailDraft?: PipelineEmailDraft;
}

export interface HunterStatusStep {
  id: string;
  label: string;
  status: StepStatus;
  timestamp: number;
  meta?: Record<string, unknown>;
}

export interface HunterMessage {
  id: string;
  role: HunterRole;
  content: string;
  timestamp: number;
  isStreaming?: boolean;
  steps?: HunterStatusStep[];
  jobs?: Job[];
  suggestedPrompts?: string[];
  attachmentName?: string;
  focusContext?: HunterFocusContext | null;
}

export interface HunterSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  lastSnippet?: string;
  jobsFoundCount: number;
  focusContext?: HunterFocusContext | null;
}

export interface SendPromptDto {
  prompt: string;
  sessionId?: string;
  idempotencyKey?: string;
  pipelineItemId?: string;
  vacancyId?: string;
  cvDocumentId?: string;
  auditId?: string;
  file?: HunterAttachment;
  filters?: {
    location?: string;
    role?: string;
    workplaceType?: string;
  };
}

export interface HunterExecutionOutcome {
  message: HunterMessage;
  session?: HunterSession;
  subscription?: SubscriptionView;
  wallet?: WalletView;
  mutated?: HunterMutatedDomain[];
}

export interface HunterStreamCallbacks {
  onStep?: (step: HunterStatusStep) => void;
  onJobs?: (jobs: Job[]) => void;
  onDelta?: (delta: string) => void;
  onDone?: (outcome: HunterExecutionOutcome) => void;
}

export interface CreateSessionDto {
  title?: string;
  initialPrompt?: string;
  focusContext?: HunterFocusContext | null;
}
