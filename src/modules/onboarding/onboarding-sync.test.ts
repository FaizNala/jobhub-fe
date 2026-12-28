import { describe, expect, it } from 'bun:test';
import {
  buildCvProfileUpdateFromOnboarding,
  getSuggestedSkillsForRoles,
  mapOnboardingWorkMode,
} from './onboarding-sync';
import {
  DEFAULT_CANDIDATE_PROFILE,
  useOnboardingStore,
  type CandidateProfile as OnboardingProfile,
} from './onboarding.store';
import type { CandidateProfile as CvProfile } from '../cv-studio/cv.types';

describe('mapOnboardingWorkMode', () => {
  it('maps onboarding lowercase work modes to CV WorkModelType', () => {
    expect(mapOnboardingWorkMode('remote')).toBe('Remote');
    expect(mapOnboardingWorkMode('hybrid')).toBe('Hybrid');
    expect(mapOnboardingWorkMode('onsite')).toBe('On-Site');
  });
});

describe('buildCvProfileUpdateFromOnboarding', () => {
  const sampleOnboarding: OnboardingProfile = {
    role: 'UI/UX & Creative Design',
    seniority: 'Lead / Staff (8+ yrs)',
    techStack: ['UI/UX Design', 'Product Strategy', 'UI/UX Design'],
    workMode: 'hybrid',
    targetSalary: '$175k - $220k+ / yr',
  };

  it('merges onboarding preferences without discarding existing locations or untouched roles', () => {
    const existing = {
      preferences: {
        targetRoles: ['Mobile Solutions Architect', 'UI/UX & Creative Design'],
        minCompensation: '$120k / yr',
        workModels: ['Remote'],
        targetLocations: ['Jakarta', 'Remote (APAC)'],
      },
    } as unknown as CvProfile;

    const dto = buildCvProfileUpdateFromOnboarding(sampleOnboarding, existing);

    expect(dto.preferences).toEqual({
      targetRoles: ['UI/UX & Creative Design', 'Mobile Solutions Architect'],
      minCompensation: '$175k - $220k+ / yr',
      workModels: ['Hybrid'],
      targetLocations: ['Jakarta', 'Remote (APAC)'],
    });
    expect(dto.hardSkills).toEqual(['UI/UX Design', 'Product Strategy']);
    expect(dto.skills).toEqual(['UI/UX Design', 'Product Strategy']);
  });

  it('provides clean empty compensation defaults when existingProfile is missing or targetSalary is omitted', () => {
    const sparse: OnboardingProfile = {
      role: 'Software & Technology',
      seniority: 'Senior (5-8 yrs)',
      techStack: ['React / Mobile Tech'],
      workMode: 'onsite',
      targetLocation: 'Jakarta',
      salaryCurrency: 'IDR',
      salaryMin: 8_000_000,
      salaryPeriod: 'monthly',
    };

    const dto = buildCvProfileUpdateFromOnboarding(sparse, null);

    expect(dto.location).toBe('Jakarta');
    expect(dto.preferences).toEqual({
      targetRoles: ['Software & Technology'],
      minCompensation: '',
      salaryMin: 8_000_000,
      salaryCurrency: 'IDR',
      salaryPeriod: 'monthly',
      workModels: ['On-Site'],
      targetLocations: ['Jakarta'],
    });
    expect(dto.hardSkills).toEqual(['React / Mobile Tech']);
  });

  it('supports multi-select roles, workModes, and targetLocations with deduplication', () => {
    const multi: OnboardingProfile = {
      role: 'Fullstack Engineer',
      roles: ['Fullstack Engineer', 'Backend Engineer', 'Fullstack Engineer'],
      seniority: 'Mid-level (3-5 yrs)',
      techStack: ['Golang', 'TypeScript'],
      workMode: 'remote',
      workModes: ['remote', 'hybrid', 'remote'],
      targetLocation: 'Remote / Worldwide',
      targetLocations: ['Remote / Worldwide', 'Bandung', 'Jakarta'],
    };

    const dto = buildCvProfileUpdateFromOnboarding(multi, null);

    expect(dto.location).toBe('Bandung');
    expect(dto.preferences).toEqual({
      targetRoles: ['Fullstack Engineer', 'Backend Engineer'],
      minCompensation: '',
      workModels: ['Remote', 'Hybrid'],
      targetLocations: ['Remote / Worldwide', 'Bandung', 'Jakarta'],
    });
    expect(dto.hardSkills).toEqual(['Golang', 'TypeScript']);
  });

  it('defaults blank locations to Remote / Flexible only when Remote or Hybrid is selected', () => {
    const onsiteOnly: OnboardingProfile = {
      role: 'Barista',
      seniority: 'Entry-level (0-2 yrs)',
      techStack: ['Espresso'],
      workMode: 'onsite',
      workModes: ['onsite'],
    };
    expect(buildCvProfileUpdateFromOnboarding(onsiteOnly, null).preferences?.targetLocations).toEqual([]);

    const remoteOnly: OnboardingProfile = {
      ...onsiteOnly,
      workMode: 'remote',
      workModes: ['remote'],
    };
    expect(buildCvProfileUpdateFromOnboarding(remoteOnly, null).preferences?.targetLocations).toEqual([
      'Remote / Flexible',
    ]);
  });
});

describe('getSuggestedSkillsForRoles', () => {
  it('returns role-relevant suggestions and a general fallback for unknown roles', () => {
    expect(getSuggestedSkillsForRoles(['Fullstack Engineer']).includes('TypeScript')).toBe(true);
    expect(getSuggestedSkillsForRoles(['UI/UX Designer']).includes('Figma')).toBe(true);
    expect(getSuggestedSkillsForRoles(['Digital Marketing']).includes('SEO / SEM')).toBe(true);
    expect(getSuggestedSkillsForRoles(['Finance & Accounting']).includes('Financial Modeling')).toBe(true);
    expect(getSuggestedSkillsForRoles(['Custom Niche Role']).includes('Communication')).toBe(true);
    expect(getSuggestedSkillsForRoles([]).includes('Communication')).toBe(true);
  });
});

describe('onboarding store draft reset', () => {
  it('preserves hasCompletedWalkthrough while clearing candidate draft and pending setup user id', () => {
    const memory = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window?: unknown }).window = {
      localStorage: {
        getItem: (k: string) => memory.get(k) ?? null,
        setItem: (k: string, v: string) => {
          memory.set(k, v);
        },
        removeItem: (k: string) => {
          memory.delete(k);
        },
      },
    };
    try {
      useOnboardingStore.getState().resetOnboarding();
      expect(useOnboardingStore.getState().candidateProfile).toEqual(DEFAULT_CANDIDATE_PROFILE);
      expect(DEFAULT_CANDIDATE_PROFILE.role).toBe('');
      expect(DEFAULT_CANDIDATE_PROFILE.seniority).toBe('');
      expect(DEFAULT_CANDIDATE_PROFILE.techStack).toEqual([]);

      useOnboardingStore.getState().completeWalkthrough();
      useOnboardingStore.getState().markProfileSetupPending('user-42');
      useOnboardingStore.getState().saveProfileSetup({ role: 'Data Analyst', techStack: ['SQL'] });
      useOnboardingStore.getState().markProfileSetupPending('user-99');

      useOnboardingStore.getState().resetCandidateDraft();

      const state = useOnboardingStore.getState();
      expect(state.hasCompletedWalkthrough).toBe(true);
      expect(state.hasCompletedProfileSetup).toBe(false);
      expect(state.pendingProfileSetupUserId).toBe(null);
      expect(state.candidateProfile).toEqual(DEFAULT_CANDIDATE_PROFILE);
    } finally {
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });
});
