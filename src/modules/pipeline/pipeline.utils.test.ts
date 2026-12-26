import { describe, expect, it } from 'bun:test';
import type { CvDocument } from '@/modules/cv-studio/cv.types';
import type { PipelineItem } from './pipeline.types';
import {
  filterAndSortPipelineItems,
  getVisiblePipelineNote,
  resolvePipelineCardScore,
} from './pipeline.utils';

function makeItem(overrides: Partial<PipelineItem> & { id: string }): PipelineItem {
  const { id, job, ...rest } = overrides;
  return {
    id,
    stage: 'shortlisted',
    notes: [],
    updatedAt: 100,
    job: {
      id: `job-${id}`,
      title: 'Software Engineer',
      company: 'Acme Corp',
      companyInitial: 'A',
      location: 'Jakarta',
      workplaceType: 'Remote',
      employmentType: 'Full-time',
      salary: 'Competitive',
      category: 'tech',
      tags: [],
      cardVariant: 'default',
      interviewStages: [],
      ...job,
    },
    ...rest,
  };
}

function makeTailoredCv(atsAfterScore: number): CvDocument {
  return {
    id: 'cv-tailored-1',
    kind: 'tailored',
    title: 'Tailored Role CV',
    targetRole: 'Software Engineer',
    isPrimary: false,
    includeInMatching: false,
    templateId: 'classic_ats',
    lastTailorReport: {
      verified: true,
      atsAfterScore,
    },
    version: 1,
    headline: '',
    summary: '',
    skills: [],
    hardSkills: [],
    softSkills: [],
    experiences: [],
    projects: [],
    organizations: [],
    education: [],
    certifications: [],
    isReadOnly: false,
    updatedAt: 0,
  };
}

describe('resolvePipelineCardScore', () => {
  it('prefers frozen appliedAtsScore over tailored and live scores', () => {
    const item = makeItem({
      id: '1',
      appliedAtsScore: 88,
      atsScore: 40,
      job: {
        id: 'job-1',
        title: 'Backend Engineer',
        company: 'Acme',
        companyInitial: 'A',
        location: 'Remote',
        workplaceType: 'Remote',
        employmentType: 'Full-time',
        salary: 'Competitive',
        category: 'tech',
        tags: [],
        cardVariant: 'default',
        interviewStages: [],
        matchMeta: { score: 75, isFallback: false },
      },
    });
    expect(resolvePipelineCardScore(item, makeTailoredCv(92))).toEqual({
      score: 88,
      label: 'ATS SCORE',
    });
  });

  it('uses tailored ATS score when not yet applied', () => {
    const item = makeItem({ id: '2', atsScore: 20 });
    expect(resolvePipelineCardScore(item, makeTailoredCv(68))).toEqual({
      score: 68,
      label: 'ATS SCORE',
    });
  });

  it('uses vacancy matchMeta score to stay aligned with Explore', () => {
    const item = makeItem({
      id: '3',
      atsScore: 0,
      job: {
        id: 'job-3',
        title: 'Senior Web Engineer',
        company: 'PT Appfuxion Consulting Indonesia',
        companyInitial: 'P',
        location: 'Jakarta',
        workplaceType: 'On-Site',
        employmentType: 'Contract',
        salary: 'Competitive',
        category: 'tech',
        tags: [],
        cardVariant: 'default',
        interviewStages: [],
        matchMeta: { score: 75, isFallback: false },
      },
    });
    expect(resolvePipelineCardScore(item)).toEqual({
      score: 75,
      label: 'CV FIT',
    });
  });

  it('returns null instead of a misleading 0% wheel when unscored', () => {
    const item = makeItem({ id: '4', atsScore: 0 });
    expect(resolvePipelineCardScore(item)).toBe(null);
  });
});

describe('getVisiblePipelineNote', () => {
  it('hides legacy auto-inserted Daily Match Deck note', () => {
    expect(getVisiblePipelineNote(['Saved from Daily Match Deck'])).toBe(null);
    expect(getVisiblePipelineNote(['saved from daily match deck  '])).toBe(null);
  });

  it('returns the latest user-authored note', () => {
    expect(
      getVisiblePipelineNote([
        'Recruiter screen Thursday 10am',
        'Saved from Daily Match Deck',
      ]),
    ).toBe('Recruiter screen Thursday 10am');
  });
});

describe('filterAndSortPipelineItems', () => {
  it('filters by query and workplace and sorts by resolved match score', () => {
    const a = makeItem({
      id: 'a',
      updatedAt: 300,
      job: {
        id: 'job-a',
        title: 'Senior Web Engineer',
        company: 'PT Appfuxion',
        companyInitial: 'P',
        location: 'Jakarta',
        workplaceType: 'On-Site',
        employmentType: 'Contract',
        salary: 'Competitive',
        category: 'tech',
        tags: [],
        cardVariant: 'default',
        interviewStages: [],
        matchMeta: { score: 75, isFallback: false },
      },
    });
    const b = makeItem({
      id: 'b',
      updatedAt: 200,
      job: {
        id: 'job-b',
        title: 'Backend Engineer',
        company: 'Beta Labs',
        companyInitial: 'B',
        location: 'Bandung',
        workplaceType: 'Remote',
        employmentType: 'Full-time',
        salary: 'Competitive',
        category: 'tech',
        tags: [],
        cardVariant: 'default',
        interviewStages: [],
        matchMeta: { score: 91, isFallback: false },
      },
    });
    const c = makeItem({
      id: 'c',
      updatedAt: 100,
      atsScore: 0,
      job: {
        id: 'job-c',
        title: 'QA Engineer',
        company: 'Gamma Tech',
        companyInitial: 'G',
        location: 'Jakarta',
        workplaceType: 'On-Site',
        employmentType: 'Full-time',
        salary: 'Competitive',
        category: 'tech',
        tags: [],
        cardVariant: 'default',
        interviewStages: [],
      },
    });

    const emptyMap = new Map<string, CvDocument>();
    expect(
      filterAndSortPipelineItems([a, b, c], {
        query: 'appfuxion',
        workplaceFilter: 'all',
        sortBy: 'updated',
        tailoredCvByVacancyId: emptyMap,
      }).map((i) => i.id),
    ).toEqual(['a']);

    expect(
      filterAndSortPipelineItems([a, b, c], {
        query: '',
        workplaceFilter: 'On-Site',
        sortBy: 'score',
        tailoredCvByVacancyId: emptyMap,
      }).map((i) => i.id),
    ).toEqual(['a', 'c']);

    expect(
      filterAndSortPipelineItems([a, b, c], {
        query: '',
        workplaceFilter: 'all',
        sortBy: 'score',
        tailoredCvByVacancyId: emptyMap,
      }).map((i) => i.id),
    ).toEqual(['b', 'a', 'c']);
  });
});
