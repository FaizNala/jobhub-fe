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
  targetType?: 'headline' | 'summary' | 'experience' | 'project' | string;
  sourceId?: string;
  bulletIndex?: number | null;
  original: string;
  suggested: string;
  reason: string;
  verified?: boolean;
  unverifiedClaims?: string[];
}

export interface CvAuditResult {
  overallScore: number;
  baselineScore?: number;
  scoreMode?: 'vacancy_match' | 'general_cv';
  rubricVersion?: string;
  deterministicScore?: number;
  semanticScore?: number;
  detectedIssues?: string[];
  summary: string;
  strengths: string[];
  gaps: string[];
  missingKeywords: string[];
  bulletRewrites: CvAuditRewrite[];
}

export interface CvAudit {
  id: string;
  vacancyId: string | null;
  cvDocumentId?: string | null;
  cvVersion?: number | null;
  cvTitle?: string;
  vacancyTitle?: string;
  vacancyCompany?: string;
  appliedIndices?: number[];
  appliedCvVersion?: number | null;
  currentCvVersion?: number | null;
  cvKind?: CvDocumentKind;
  sourceCvId?: string | null;
  isStale?: boolean;
  canApply?: boolean;
  isVacancyActive?: boolean | null;
  tier: AuditTier;
  modelUsed: string;
  result: CvAuditResult;
  promptTokens: number;
  completionTokens: number;
  cachedTokens: number;
  costCredits: number;
  createdAt: number;
}

export interface ApplyAuditFixesDto {
  rewriteIndices?: number[];
  addKeywords?: string[];
  expectedVersion?: number;
}

export interface ApplyAuditFixesResult {
  auditId: string;
  cvDocument: CvDocument;
  appliedRewrites: number[];
  skippedRewrites: { index: number; reason: string }[];
  addedKeywords: string[];
  version: number;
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
  cvDocumentId?: string;
  idempotencyKey?: string;
}

export interface ApiCvAuditRewrite {
  section?: string;
  target_type?: string;
  source_id?: string;
  bullet_index?: number | null;
  original?: string;
  suggested?: string;
  reason?: string;
  verified?: boolean;
  unverified_claims?: string[] | null;
}

export interface ApiCvAuditResult {
  overall_score?: number;
  baseline_score?: number;
  score_mode?: string;
  rubric_version?: string;
  deterministic_score?: number;
  semantic_score?: number;
  detected_issues?: string[] | null;
  summary?: string;
  strengths?: string[] | null;
  gaps?: string[] | null;
  missing_keywords?: string[] | null;
  bullet_rewrites?: ApiCvAuditRewrite[] | null;
}

export interface ApiCvAudit {
  id: number | string;
  vacancy_id?: number | string | null;
  cv_document_id?: number | string | null;
  cv_version?: number | null;
  cv_title?: string | null;
  vacancy_title?: string | null;
  vacancy_company?: string | null;
  applied_indices?: number[] | null;
  applied_cv_version?: number | null;
  current_cv_version?: number | null;
  cv_kind?: string | null;
  source_cv_id?: number | string | null;
  is_stale?: boolean;
  can_apply?: boolean;
  is_vacancy_active?: boolean | null;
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

export type CvDocumentKind = 'base' | 'tailored';

export type CvTemplateId =
  | 'classic_ats'
  | 'modern_executive'
  | 'compact_technical'
  | 'editorial_clean';

export interface CvContactOverride {
  email?: string;
  phone?: string;
  location?: string;
  portfolio?: string;
  github?: string;
  linkedin?: string;
  showGitHub?: boolean;
  showPortfolio?: boolean;
}

export interface TailorReportSnapshot {
  verified: boolean;
  unverifiedClaims?: string[];
  droppedUnknownIds?: string[];
  suggestedSkillsToConfirm?: string[];
  rationale?: string;
  atsBeforeScore?: number;
  atsAfterScore?: number;
  modelUsed?: string;
  vacancyId?: string;
  sourceCvId?: string;
}

export interface CvDocument {
  id: string;
  kind: CvDocumentKind;
  title: string;
  targetRole: string;
  seniority?: string;
  salaryMinOverride?: number;
  workplaceTypesOverride?: WorkModelType[];
  isPrimary: boolean;
  includeInMatching: boolean;
  templateId: CvTemplateId;
  contactOverride?: CvContactOverride;
  targetVacancyId?: string;
  targetVacancyTitle?: string;
  targetCompany?: string;
  sourceCvId?: string;
  sourceCvVersion?: number;
  tailoredAt?: number;
  lastTailorReport?: TailorReportSnapshot;
  version: number;
  headline: string;
  summary: string;
  skills: string[];
  hardSkills: string[];
  softSkills: string[];
  experiences: WorkExperience[];
  projects: ProjectItem[];
  organizations: OrganizationItem[];
  education: Education[];
  certifications: CertificationItem[];
  isReadOnly: boolean;
  isVacancyActive?: boolean;
  updatedAt: number;
}

export interface CvEntitlements {
  effectivePlanSlug: string;
  isPro: boolean;
  maxBaseCvs: number;
  allowedTemplates: CvTemplateId[];
  multiCvMatching: boolean;
  maxContextTokens: number;
}

export interface RoleCoverageEntry {
  role: string;
  source: 'cv' | 'exploration';
  coveredByCvId?: string;
  coveredByTitle?: string;
  isFallback: boolean;
}

export interface CvDocumentListResult {
  documents: CvDocument[];
  entitlements: CvEntitlements;
  activeBaseCount: number;
  activeTailoredCount: number;
  roleCoverage: RoleCoverageEntry[];
  effectiveDiscoveryRoles: string[];
}

export interface CvSnapshotPayload {
  fullName: string;
  location: string;
  contact: ContactInfo;
  title: string;
  targetRole: string;
  seniority?: string;
  templateId: CvTemplateId;
  headline: string;
  summary: string;
  skills: string[];
  hardSkills: string[];
  softSkills: string[];
  experiences: WorkExperience[];
  projects: ProjectItem[];
  organizations: OrganizationItem[];
  education: Education[];
  certifications: CertificationItem[];
}

export interface CvSnapshot {
  id: string;
  cvDocumentId?: string;
  cvVersion: number;
  title: string;
  templateId: CvTemplateId;
  contentHash: string;
  snapshot: CvSnapshotPayload;
  createdAt: number;
}

export interface CreateBaseCvDto {
  title: string;
  targetRole: string;
  seniority?: string;
  salaryMinOverride?: number;
  workplaceTypesOverride?: WorkModelType[];
  includeInMatching?: boolean;
  templateId?: CvTemplateId;
  contactOverride?: CvContactOverride;
  headline?: string;
  summary?: string;
  skills?: string[];
  hardSkills?: string[];
  softSkills?: string[];
  experiences?: WorkExperience[];
  projects?: ProjectItem[];
  organizations?: OrganizationItem[];
  education?: Education[];
  certifications?: CertificationItem[];
}

export type UpdateCvDocumentDto = Partial<CreateBaseCvDto> & {
  version?: number;
};

export interface TailorCvDto {
  vacancyId: string;
  sourceCvId?: string;
  auditId?: string;
  customInstructions?: string;
  idempotencyKey?: string;
}

export interface TailorVerificationReport {
  verified: boolean;
  unverifiedClaims: string[];
  droppedUnknownIds: string[];
  suggestedSkillsToConfirm: string[];
  rationale: string;
}

export interface TailorCvOutcome {
  cvDocument: CvDocument;
  atsBefore: ATSMatchResult;
  atsAfter: ATSMatchResult;
  report: TailorVerificationReport;
  subscription?: SubscriptionView;
  wallet?: WalletView;
  updated: boolean;
  modelUsed: string;
  costCredits: number;
}
