import { describe, expect, it } from 'bun:test';
import {
  mapApiATSMatchToResult,
  mapApiProfileToCandidateProfile,
  mapCalculateATSDtoToPayload,
  mapUpdateProfileDtoToPayload,
} from './cv.mapper';

describe('cv.mapper', () => {
  it('maps backend snake_case candidate profile to frontend CandidateProfile', () => {
    const profile = mapApiProfileToCandidateProfile({
      id: 9,
      full_name: 'Maya Putri',
      headline: 'Senior Go & Mobile Engineer',
      summary: 'Built low-latency mobile clients.',
      location: 'Jakarta',
      contact: {
        email: 'maya@example.com',
        location: 'Jakarta',
        github: 'https://github.com/maya',
      },
      preferences: {
        target_roles: ['Staff Engineer'],
        min_compensation: '$140k',
        work_models: ['Remote', 'Hybrid'],
        target_locations: ['Singapore'],
      },
      skills: ['Go', 'TypeScript'],
      hard_skills: ['Go', 'PostgreSQL'],
      soft_skills: ['Mentorship'],
      experiences: [
        {
          id: 'exp-1',
          company: 'Acme',
          role: 'Lead Engineer',
          period: '2024 - Present',
          highlights: ['Reduced latency by 35%'],
        },
      ],
      projects: [
        {
          id: 'proj-1',
          name: 'Jobhub',
          role: 'Architect',
          period: '2026',
          tech_stack: ['Expo', 'Go'],
          highlights: ['Live sync'],
        },
      ],
      organizations: [],
      education: [],
      certifications: [
        {
          id: 'cert-1',
          name: 'AWS SA',
          issuer: 'AWS',
          issue_date: '2025-06',
          credential_url: 'https://aws.amazon.com/verify/1',
        },
      ],
      updated_at: '2026-12-07T09:00:00Z',
    });

    expect(profile.id).toBe('9');
    expect(profile.fullName).toBe('Maya Putri');
    expect(profile.hardSkills).toEqual(['Go', 'PostgreSQL']);
    expect(profile.preferences?.targetRoles).toEqual(['Staff Engineer']);
    expect(profile.projects[0].techStack).toEqual(['Expo', 'Go']);
    expect(profile.certifications[0].issueDate).toBe('2025-06');
    expect(profile.updatedAt).toBe(Date.parse('2026-12-07T09:00:00Z'));
  });

  it('maps profile update DTO and ATS endpoints cleanly', () => {
    const profilePayload = mapUpdateProfileDtoToPayload({
      fullName: 'Maya Putri',
      hardSkills: ['Go', 'React Native'],
      preferences: {
        targetRoles: ['Mobile Lead'],
        minCompensation: '$160k',
        workModels: ['Remote'],
        targetLocations: ['Remote'],
      },
    });

    expect(profilePayload).toEqual({
      full_name: 'Maya Putri',
      hard_skills: ['Go', 'React Native'],
      preferences: {
        target_roles: ['Mobile Lead'],
        min_compensation: '$160k',
        work_models: ['Remote'],
        target_locations: ['Remote'],
      },
    });

    expect(mapCalculateATSDtoToPayload({ jobId: '21', targetRequirements: ['Go'] })).toEqual({
      vacancy_id: 21,
      job_id: 21,
      target_requirements: ['Go'],
    });

    expect(
      mapApiATSMatchToResult({
        score: 88,
        matched_keywords: ['Go'],
        missing_keywords: ['Kubernetes'],
        suggestions: ['Add production Kubernetes metrics'],
      })
    ).toEqual({
      score: 88,
      matchedKeywords: ['Go'],
      missingKeywords: ['Kubernetes'],
      suggestions: ['Add production Kubernetes metrics'],
    });
  });
});
