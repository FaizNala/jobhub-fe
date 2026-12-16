import type { SubscriptionView, WalletView } from '@/modules/auth/auth.types';
import { Job } from '@/modules/vacancies/vacancies.types';

export type HunterRole = 'user' | 'agent' | 'system';

export type StepStatus = 'pending' | 'running' | 'completed' | 'failed';

export interface HunterAttachment {
  uri: string;
  name: string;
  mimeType?: string;
  size?: number;
  file?: File;
}

export interface HunterCvUpdateMeta {
  type: 'cv_updated';
  mode: 'merge' | 'replace';
  fullName?: string;
  headline?: string;
  summaryItems: string[];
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
}

export interface HunterSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  lastSnippet?: string;
  jobsFoundCount: number;
}

export interface SendPromptDto {
  prompt: string;
  sessionId?: string;
  idempotencyKey?: string;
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
}
