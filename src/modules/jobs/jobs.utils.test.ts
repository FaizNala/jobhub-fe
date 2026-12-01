import { describe, expect, it } from 'bun:test';
import { buildJobMatchScoreMap, computeJobMatchScore } from './jobs.utils';
import type { Job } from './jobs.types';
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
});
