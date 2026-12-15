import type { SubscriptionView, WalletView } from '@/modules/auth/auth.types';

export interface WorkExperience {
  id: string;
  company: string;
  role: string;
  period: string;
  location?: string;
  highlights: string[];
}

export interface ProjectItem {
  id: string;
  name: string;
  role: string;
  period: string;
  techStack: string[];
  description?: string;
  overview?: string;
  highlights: string[];
  url?: string;
}

export interface OrganizationItem {
  id: string;
  organization: string;
  role: string;
  period: string;
  description: string;
  highlights?: string[];
}

export interface Education {
  id: string;
  school: string;
  degree: string;
  field?: string;
  year: string;
  gpa?: string;
  highlights?: string[];
}

export interface CertificationItem {
  id: string;
  name: string;
  issuer: string;
  issueDate: string;
  credentialUrl?: string;
}

export interface ContactInfo {
  email: string;
  phone?: string;
  location: string;
  portfolio?: string;
  github?: string;
  linkedin?: string;
}

export interface CvAuditItem {
  type: 'strength' | 'warning' | 'tip';
  section: string;
  message: string;
  suggestion?: string;
}

export interface CvHealthMetrics {
  score: number; // 0 - 100
  level: 'Needs Polish' | 'Good' | 'Strong' | 'Executive Ready';
  completedSections: number;
  totalSections: number;
  auditItems: CvAuditItem[];
}

export type WorkModelType = 'Remote' | 'Hybrid' | 'On-Site';

export interface JobPreferences {
  targetRoles: string[];
  minCompensation: string;
  salaryMin?: number;
  salaryCurrency?: string;
  salaryPeriod?: 'monthly' | 'yearly';
  workModels: WorkModelType[];
  targetLocations: string[];
}

export interface CandidateProfile {
  id: string;
  fullName: string;
  headline: string;
  summary: string;
  location: string;
  contact?: ContactInfo;
  preferences?: JobPreferences;
  skills: string[]; // aggregate legacy
  hardSkills: string[];
  softSkills: string[];
  experiences: WorkExperience[];
  projects: ProjectItem[];
  organizations: OrganizationItem[];
  education: Education[];
  certifications: CertificationItem[];
  updatedAt: number;
}

export interface ATSMatchResult {
  score: number; // 0 - 100
  matchedKeywords: string[];
  missingKeywords: string[];
  suggestions: string[];
}

export type UpdateProfileDto = Partial<Omit<CandidateProfile, 'id' | 'updatedAt'>>;

export interface CalculateATSDto {
  jobId: string;
  targetRequirements?: string[];
}

export type AuditTier = 'standard' | 'deep';

export interface CvAuditRewrite {
  section: string;
  original: string;
  suggested: string;
  reason: string;
}

export interface CvAuditResult {
  overallScore: number;
  summary: string;
  strengths: string[];
  gaps: string[];
  missingKeywords: string[];
  bulletRewrites: CvAuditRewrite[];
}

export interface CvAudit {
  id: string;
  vacancyId: string | null;
  tier: AuditTier;
  modelUsed: string;
  result: CvAuditResult;
  promptTokens: number;
  completionTokens: number;
  cachedTokens: number;
  costCredits: number;
  createdAt: number;
}

export interface CvAuditMeta {
  tier: AuditTier;
  estimatedCredits: number;
  availableCredits: number;
  aiConfigured: boolean;
}

export interface CvAuditDashboard {
  audits: CvAudit[];
  meta: CvAuditMeta;
}

export interface CvAuditExecutionOutcome {
  audit: CvAudit;
  subscription?: SubscriptionView;
  wallet?: WalletView;
  replayed: boolean;
}

export interface RunCvAuditDto {
  vacancyId?: string;
  idempotencyKey?: string;
}

export interface ApiCvAuditRewrite {
  section?: string;
  original?: string;
  suggested?: string;
  reason?: string;
}

export interface ApiCvAuditResult {
  overall_score?: number;
  summary?: string;
  strengths?: string[] | null;
  gaps?: string[] | null;
  missing_keywords?: string[] | null;
  bullet_rewrites?: ApiCvAuditRewrite[] | null;
}

export interface ApiCvAudit {
  id: number | string;
  vacancy_id?: number | string | null;
  tier?: string;
  model_used?: string;
  result?: ApiCvAuditResult | null;
  prompt_tokens?: number;
  completion_tokens?: number;
  cached_tokens?: number;
  cost_micro_usd?: number;
  created_at?: string | number | null;
}

export interface ApiCvAuditMeta {
  tier?: string;
  estimated_credits?: number;
  available_credits?: number;
  ai_configured?: boolean;
}

export interface ApiCvAuditDashboard {
  audits?: ApiCvAudit[] | null;
  meta?: ApiCvAuditMeta | null;
}

export interface ApiCvAuditExecution {
  audit?: ApiCvAudit | null;
  subscription?: Record<string, unknown> | null;
  wallet?: Record<string, unknown> | null;
}
