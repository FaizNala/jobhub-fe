import { describe, expect, it } from 'bun:test';
import {
  buildJobMatchScoreMap,
  computeJobMatchScore,
  resolveDailyMatchHeroState,
} from './vacancies.utils';
import type { Job } from './vacancies.types';
import type { CandidateProfile } from '../cv-studio/cv.types';

const sampleJob: Job = {
  id: 'job-1',
  title: 'Staff React Native Engineer',
  company: 'Acme Mobile',
  companyInitial: 'A',
  location: 'Remote',
  workplaceType: 'Remote',
  employmentType: 'Full-time',
  salary: '$160k - $195k',
  category: 'tech',
  tags: ['React Native', 'TypeScript', 'Mobile'],
  cardVariant: 'default',
  interviewStages: [],
};

const baseProfile: CandidateProfile = {
  id: 'cand-1',
  fullName: 'Alex Morgan',
  headline: 'Senior React Native Systems Engineer',
  summary: 'Mobile architecture specialist.',
  location: 'Remote',
  skills: ['TypeScript'],
  hardSkills: ['React Native', 'TypeScript', 'GraphQL'],
  softSkills: ['Mentorship'],
  preferences: {
    targetRoles: ['Staff Mobile Engineer'],
    minCompensation: '$150k',
    workModels: ['Remote'],
    targetLocations: ['Remote'],
  },
  experiences: [],
  projects: [],
  organizations: [],
  education: [],
  certifications: [],
  updatedAt: 0,
};

describe('computeJobMatchScore', () => {
  it('returns undefined when profile or job is missing', () => {
    expect(computeJobMatchScore(undefined, baseProfile)).toBe(undefined);
    expect(computeJobMatchScore(sampleJob, null)).toBe(undefined);
  });

  it('scores aligned roles higher than misaligned ones', () => {
    const highScore = computeJobMatchScore(sampleJob, baseProfile);
    const lowJob: Job = {
      ...sampleJob,
      id: 'job-2',
      title: 'Corporate Tax Accountant',
      workplaceType: 'On-Site',
      tags: ['IFRS', 'Auditing', 'Taxation'],
    };
    const lowScore = computeJobMatchScore(lowJob, baseProfile);

    expect(typeof highScore).toBe('number');
    expect(typeof lowScore).toBe('number');
    expect((highScore ?? 0) > (lowScore ?? 0)).toBe(true);
  });

  it('builds a score map keyed by job id', () => {
    const scores = buildJobMatchScoreMap([sampleJob], baseProfile);
    const jobScore = scores['job-1'] ?? -1;
    expect(typeof scores['job-1']).toBe('number');
    expect(jobScore >= 45 && jobScore <= 99).toBe(true);
  });

  it('prefers local/matching country and worldwide remote over foreign on-site roles', () => {
    const jakartaProfile: CandidateProfile = {
      ...baseProfile,
      location: 'Jakarta, Indonesia',
      preferences: {
        targetRoles: ['Mobile Engineer'],
        minCompensation: 'Rp 15jt/mo',
        workModels: ['Hybrid', 'Remote'],
        targetLocations: ['Jakarta, Indonesia'],
      },
    };
    const jakartaHybrid: Job = {
      ...sampleJob,
      id: 'id-1',
      location: 'Jakarta',
      countryCode: 'ID',
      workplaceType: 'Hybrid',
    };
    const nyOnsite: Job = {
      ...sampleJob,
      id: 'us-1',
      location: 'New York, USA',
      countryCode: 'US',
      workplaceType: 'On-Site',
    };

    const localScore = computeJobMatchScore(jakartaHybrid, jakartaProfile) ?? 0;
    const foreignScore = computeJobMatchScore(nyOnsite, jakartaProfile) ?? 0;
    expect(localScore > foreignScore).toBe(true);
  });
});

describe('resolveDailyMatchHeroState', () => {
  it('returns curated mode when topJob is present', () => {
    const state = resolveDailyMatchHeroState(sampleJob, baseProfile, 6);
    expect(state.mode).toBe('curated');
    expect(state.badgeLabel).toBe("TODAY'S PICK");
    expect(state.statusPill).toBe('6 Curated');
    expect(state.ctaLabel).toBe('Review Match Deck');
  });

  it('returns onboarding mode for newly registered users without target roles or headline', () => {
    const emptyProfile: CandidateProfile = {
      ...baseProfile,
      headline: '',
      skills: [],
      hardSkills: [],
      preferences: {
        targetRoles: [],
        minCompensation: '',
        workModels: [],
        targetLocations: [],
      },
    };
    const state = resolveDailyMatchHeroState(undefined, emptyProfile, 0);
    expect(state.mode).toBe('onboarding');
    expect(state.badgeLabel).toBe('DAILY MATCH');
    expect(state.title).toBe('Tailor daily matches');
    expect(state.subtitle).toBe('Pick target roles and work setup');
    expect(state.statusPill).toBe('');
    expect(state.tags).toEqual([]);
    expect(state.ctaLabel).toBe('Set Target Roles');
    expect(state.ctaRoute).toBe('/setup-profile');
  });

  it('returns ready mode with saved target role and Start Job Hunt CTA when feed is empty after onboarding', () => {
    const state = resolveDailyMatchHeroState(undefined, baseProfile, 0);
    expect(state.mode).toBe('ready');
    expect(state.badgeLabel).toBe('DAILY MATCH');
    expect(state.title).toBe('Find Staff Mobile Engineer roles');
    expect(state.subtitle).toBe('Target saved · Ready to search');
    expect(state.statusPill).toBe('');
    expect(state.tags).toEqual([]);
    expect(state.ctaLabel).toBe('Start Job Hunt');
    expect(state.ctaRoute).toBe('/agent');
  });
});
