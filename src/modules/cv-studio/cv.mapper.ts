import { camelize, parseApiTimestamp, snakize, toNumericApiId } from '@/services/api/api-utils';
import {
  ATSMatchResult,
  CalculateATSDto,
  CandidateProfile,
  UpdateProfileDto,
  WorkModelType,
} from './cv.types';

export type ApiCandidateProfile = Record<string, unknown> & {
  updated_at?: string | number | null;
  created_at?: string | number | null;
};
export type ApiATSMatchResult = Record<string, unknown>;

const VALID_WORK_MODELS = new Set<WorkModelType>(['Remote', 'Hybrid', 'On-Site']);

export function mapApiProfileToCandidateProfile(raw: ApiCandidateProfile): CandidateProfile {
  const data = camelize<Partial<CandidateProfile>>(raw);
  const workModels = (data.preferences?.workModels ?? []).filter((m): m is WorkModelType =>
    VALID_WORK_MODELS.has(m)
  );

  return {
    id: String(data.id ?? ''),
    fullName: data.fullName ?? '',
    headline: data.headline ?? '',
    summary: data.summary ?? '',
    location: data.location ?? '',
    contact: data.contact
      ? {
          email: data.contact.email ?? '',
          location: data.contact.location ?? data.location ?? '',
          phone: data.contact.phone,
          portfolio: data.contact.portfolio,
          github: data.contact.github,
          linkedin: data.contact.linkedin,
        }
      : undefined,
    preferences: data.preferences
      ? {
          targetRoles: data.preferences.targetRoles ?? [],
          minCompensation: data.preferences.minCompensation ?? '',
          workModels: workModels.length > 0 ? workModels : ['Remote'],
          targetLocations: data.preferences.targetLocations ?? [],
        }
      : undefined,
    skills: data.skills ?? [],
    hardSkills: data.hardSkills ?? [],
    softSkills: data.softSkills ?? [],
    experiences: (data.experiences ?? []).map((item) => ({
      ...item,
      highlights: item.highlights ?? [],
    })),
    projects: (data.projects ?? []).map((item) => ({
      ...item,
      techStack: item.techStack ?? [],
      highlights: item.highlights ?? [],
    })),
    organizations: data.organizations ?? [],
    education: data.education ?? [],
    certifications: data.certifications ?? [],
    updatedAt: parseApiTimestamp(raw.updated_at ?? raw.created_at),
  };
}

export function mapUpdateProfileDtoToPayload(dto: UpdateProfileDto): Record<string, unknown> {
  return snakize(dto) as Record<string, unknown>;
}

export function mapApiATSMatchToResult(raw: ApiATSMatchResult): ATSMatchResult {
  const data = camelize<Partial<ATSMatchResult>>(raw);
  return {
    score: data.score ?? 0,
    matchedKeywords: data.matchedKeywords ?? [],
    missingKeywords: data.missingKeywords ?? [],
    suggestions: data.suggestions ?? [],
  };
}

export function mapCalculateATSDtoToPayload(dto: CalculateATSDto) {
  const resolvedId = toNumericApiId(dto.jobId);
  return {
    vacancy_id: resolvedId,
    job_id: resolvedId,
    target_requirements: dto.targetRequirements,
  };
}
