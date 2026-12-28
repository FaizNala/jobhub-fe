import type {
  CandidateProfile as CvCandidateProfile,
  UpdateProfileDto,
  WorkModelType,
} from '@/modules/cv-studio/cv.types';
import type { CandidateProfile as OnboardingProfile } from './onboarding.store';

const WORK_MODE_MAP: Record<OnboardingProfile['workMode'], WorkModelType> = {
  remote: 'Remote',
  hybrid: 'Hybrid',
  onsite: 'On-Site',
};

/**
 * Converts lower-case onboarding workMode identifiers into CV Studio WorkModelType labels.
 */
export function mapOnboardingWorkMode(
  workMode: OnboardingProfile['workMode']
): WorkModelType {
  return WORK_MODE_MAP[workMode];
}

function dedupeTrimmed(values: string[]): string[] {
  return Array.from(
    new Set(values.map((item) => item.trim()).filter(Boolean))
  );
}

/**
 * Builds a partial CV profile update DTO from completed post-register onboarding selections,
 * preserving untouched preference fields such as targetLocations and prior role preferences.
 */
export function buildCvProfileUpdateFromOnboarding(
  onboarding: OnboardingProfile,
  existingProfile?: CvCandidateProfile | null
): UpdateProfileDto {
  const existingPrefs = existingProfile?.preferences;
  const targetRoles = dedupeTrimmed([
    ...(onboarding.roles ?? []),
    onboarding.role,
    ...(existingPrefs?.targetRoles ?? []),
  ]);
  const workModeSources =
    onboarding.workModes && onboarding.workModes.length > 0
      ? onboarding.workModes
      : [onboarding.workMode];
  const workModels: WorkModelType[] = Array.from(
    new Set(workModeSources.map(mapOnboardingWorkMode))
  );
  const allowsRemoteOrHybrid =
    workModels.includes('Remote') || workModels.includes('Hybrid');
  const rawOnboardingLocations = dedupeTrimmed([
    ...(onboarding.targetLocations ?? []),
    onboarding.targetLocation ?? '',
  ]);
  const targetLocations = rawOnboardingLocations.length > 0
    ? dedupeTrimmed([
        ...rawOnboardingLocations,
        ...(existingPrefs?.targetLocations ?? []),
      ])
    : existingPrefs?.targetLocations && existingPrefs.targetLocations.length > 0
      ? existingPrefs.targetLocations
      : allowsRemoteOrHybrid
        ? ['Remote / Flexible']
        : [];
  const minCompensation =
    onboarding.targetSalary?.trim() ||
    existingPrefs?.minCompensation ||
    '';
  const salaryMin = onboarding.salaryMin ?? existingPrefs?.salaryMin;
  const salaryCurrency = onboarding.salaryCurrency ?? existingPrefs?.salaryCurrency;
  const salaryPeriod = onboarding.salaryPeriod ?? existingPrefs?.salaryPeriod;
  const dedupedSkills = dedupeTrimmed(onboarding.techStack);
  const topLocationCandidate = rawOnboardingLocations.find(
    (loc) => !/flexible|worldwide|anywhere|global/i.test(loc)
  );

  return {
    ...(topLocationCandidate ? { location: topLocationCandidate } : {}),
    preferences: {
      targetRoles,
      minCompensation,
      ...(typeof salaryMin === 'number' ? { salaryMin } : {}),
      ...(salaryCurrency ? { salaryCurrency } : {}),
      ...(salaryPeriod ? { salaryPeriod } : {}),
      workModels,
      targetLocations,
    },
    ...(dedupedSkills.length > 0
      ? {
          hardSkills: dedupedSkills,
          skills: dedupedSkills,
        }
      : {}),
  };
}

const ROLE_SKILL_BUCKETS: { pattern: RegExp; skills: string[] }[] = [
  {
    pattern: /software|engineer|developer|fullstack|backend|frontend|mobile|devops|qa|test|architect|tech/i,
    skills: [
      'TypeScript',
      'JavaScript',
      'React',
      'Node.js',
      'Golang',
      'Python',
      'SQL',
      'PostgreSQL',
      'REST APIs',
      'Git',
      'Docker',
      'System Design',
    ],
  },
  {
    pattern: /ui|ux|design|creative|graphic|brand/i,
    skills: [
      'Figma',
      'User Research',
      'Wireframing',
      'Prototyping',
      'Design Systems',
      'Visual Design',
      'Usability Testing',
      'Interaction Design',
      'Typography',
      'Brand Identity',
    ],
  },
  {
    pattern: /product|project|scrum|agile|program/i,
    skills: [
      'Product Strategy',
      'Roadmapping',
      'User Stories',
      'Agile / Scrum',
      'Stakeholder Management',
      'Jira',
      'Data Analysis',
      'SQL',
      'A/B Testing',
      'Cross-functional Leadership',
    ],
  },
  {
    pattern: /market|growth|seo|content|social|comm/i,
    skills: [
      'SEO / SEM',
      'Content Strategy',
      'Performance Marketing',
      'Google Analytics',
      'Copywriting',
      'Social Media Strategy',
      'Email Marketing',
      'Meta / Google Ads',
      'Conversion Optimization',
      'Brand Storytelling',
    ],
  },
  {
    pattern: /data|analytics|bi|ml|ai|scientist/i,
    skills: [
      'SQL',
      'Python',
      'Data Visualization',
      'Tableau / Looker',
      'Excel / Sheets',
      'Statistical Analysis',
      'ETL Pipelines',
      'A/B Testing',
      'Power BI',
      'Machine Learning',
    ],
  },
  {
    pattern: /finance|account|audit|tax|legal/i,
    skills: [
      'Financial Modeling',
      'Excel',
      'Budgeting & Forecasting',
      'Financial Reporting',
      'Audit & Compliance',
      'Taxation',
      'Reconciliation',
      'ERP Systems',
      'Risk Management',
      'SAP / Accurate',
    ],
  },
  {
    pattern: /sales|business dev|account exec|partnership/i,
    skills: [
      'Pipeline Management',
      'CRM (Salesforce / HubSpot)',
      'Prospecting',
      'Negotiation',
      'Account Management',
      'Lead Qualification',
      'B2B Sales',
      'Forecasting',
      'Presentation Skills',
      'Client Retention',
    ],
  },
  {
    pattern: /hr|people|recruit|talent|operations|ops/i,
    skills: [
      'Talent Acquisition',
      'People Operations',
      'Process Improvement',
      'Onboarding',
      'HRIS Systems',
      'SOP Documentation',
      'Vendor Management',
      'Stakeholder Coordination',
      'Excel / Sheets',
      'Performance Management',
    ],
  },
];

const GENERAL_SKILL_FALLBACK = [
  'Communication',
  'Problem Solving',
  'Project Management',
  'Data Analysis',
  'Excel / Sheets',
  'Stakeholder Management',
  'Presentation Skills',
  'Process Improvement',
  'Research & Reporting',
  'Cross-functional Collaboration',
];

/**
 * Returns relevant skill suggestions tailored to the user's selected target roles.
 */
export function getSuggestedSkillsForRoles(roles: string[]): string[] {
  const cleaned = dedupeTrimmed(roles);
  if (cleaned.length === 0) return GENERAL_SKILL_FALLBACK;

  const combined: string[] = [];
  for (const role of cleaned) {
    for (const bucket of ROLE_SKILL_BUCKETS) {
      if (bucket.pattern.test(role)) {
        combined.push(...bucket.skills);
      }
    }
  }
  const unique = dedupeTrimmed(combined);
  if (unique.length === 0) return GENERAL_SKILL_FALLBACK;
  return unique.slice(0, 14);
}
