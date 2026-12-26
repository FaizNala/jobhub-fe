import { describe, expect, it } from 'bun:test';
import {
  buildJobMatchScoreMap,
  computeJobMatchScore,
  extractDeckRolePreview,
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
    expect(jobScore >= 0 && jobScore <= 100).toBe(true);
  });

  it('matches multi-word requirements and stays aligned with backend ATS bonuses', () => {
    const multiWordJob: Job = {
      ...sampleJob,
      id: 'id-multi',
      title: 'Project Lead',
      tags: ['Data Centre'],
      requirements: ['Career development and a promote from within culture'],
    };
    const thinProfile: CandidateProfile = {
      ...baseProfile,
      headline: '',
      summary: '',
      skills: [],
      hardSkills: ['HTML'],
      softSkills: [],
      experiences: [],
      preferences: { targetRoles: ['Finance'], minCompensation: '', workModels: ['On-Site'], targetLocations: [] },
    };
    expect(computeJobMatchScore(multiWordJob, thinProfile)).toBe(0);

    const richProfile: CandidateProfile = {
      ...baseProfile,
      headline: 'Senior Project Lead',
      summary: 'Experienced project lead delivering hyperscale data centre expansion and career development programs.',
      hardSkills: ['Data Centre'],
      experiences: [
        {
          id: 'exp-1',
          company: 'Acme',
          role: 'Lead',
          period: '2022 - Present',
          highlights: ['Led data centre delivery across Indonesia'],
        },
      ],
    };
    expect(computeJobMatchScore(multiWordJob, richProfile)).toBe(50);
  });

  it('excludes targetRoles and scraped headings and has no +25 floor on zero match', () => {
    const aiJob: Job = {
      ...sampleJob,
      id: 'id-ai',
      title: 'Senior AI Engineer',
      tags: ['Python', 'LLM'],
      requirements: [
        'In order to launch the missions successfully, you need to have:',
        'What you\'ll need:',
      ],
    };
    const phpProfile: CandidateProfile = {
      ...baseProfile,
      headline: 'PHP Engineer',
      summary: 'Long summary about PHP and MySQL CRUD platforms built for internal teams.',
      skills: [],
      hardSkills: ['PHP', 'MySQL'],
      softSkills: [],
      preferences: {
        targetRoles: ['Senior AI Engineer', 'Python', 'LLM'],
        minCompensation: '',
        workModels: ['Remote'],
        targetLocations: [],
      },
      experiences: [
        { id: 'e1', company: 'WebCo', role: 'Dev', period: '2023', highlights: ['Built admin panels.'] },
      ],
    };
    expect(computeJobMatchScore(aiJob, phpProfile)).toBe(0);
  });
});

describe('resolveDailyMatchHeroState', () => {
  it('returns curated mode when topJob is present', () => {
    const state = resolveDailyMatchHeroState(sampleJob, baseProfile, 6);
    expect(state.mode).toBe('curated');
    expect(state.badgeLabel).toBe("TODAY'S PICK");
    expect(state.statusPill).toBe('6 Curated');
    expect(state.ctaLabel).toBe('Review Match Deck');
    expect(state.isLowMatch).toBe(false);
  });

  it('uses a neutral NEXT IN DECK badge when topScore is below 50', () => {
    const lowState = resolveDailyMatchHeroState(sampleJob, baseProfile, 6, false, 39);
    expect(lowState.badgeLabel).toBe('NEXT IN DECK');
    expect(lowState.isLowMatch).toBe(true);

    const highState = resolveDailyMatchHeroState(sampleJob, baseProfile, 6, false, 78);
    expect(highState.badgeLabel).toBe("TODAY'S PICK");
    expect(highState.isLowMatch).toBe(false);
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

  it('returns quota_reached mode when daily review quota is exhausted', () => {
    const state = resolveDailyMatchHeroState(undefined, baseProfile, 0, true);
    expect(state.mode).toBe('quota_reached');
    expect(state.ctaRoute).toBe('/explore');
    expect(state.title).toBe("Today's deck complete");
  });
});

describe('extractDeckRolePreview', () => {
  it('filters scraped headings and duplicates already in description, capped at 3 bullets', () => {
    const job: Job = {
      ...sampleJob,
      description: 'Lead mobile architecture and ship reliable React Native releases across iOS and Android.',
      requirements: [
        'Requirements:',
        '- Lead mobile architecture',
        '• 4+ years building React Native apps',
        'Strong TypeScript and GraphQL experience',
        'Strong TypeScript and GraphQL experience',
        'Familiar with CI/CD pipelines',
        'Mentoring junior engineers',
      ],
    };

    const preview = extractDeckRolePreview(job);
    expect(preview.summary).toBe(
      'Lead mobile architecture and ship reliable React Native releases across iOS and Android.',
    );
    expect(preview.requirements).toEqual([
      '4+ years building React Native apps',
      'Strong TypeScript and GraphQL experience',
      'Familiar with CI/CD pipelines',
    ]);
  });

  it('returns empty preview when role has neither description nor requirements', () => {
    const job: Job = {
      ...sampleJob,
      description: '   ',
      requirements: [],
    };
    const preview = extractDeckRolePreview(job);
    expect(preview).toEqual({ summary: null, requirements: [] });
  });
});
