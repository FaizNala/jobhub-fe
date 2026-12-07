import { describe, expect, it } from 'bun:test';
import { mapApiVacancyToJob, mapJobDtoToApiPayload } from './jobs.mapper';

describe('jobs.mapper', () => {
  it('maps backend snake_case vacancy payload into frontend Job domain model', () => {
    const job = mapApiVacancyToJob({
      id: 42,
      title: 'Staff Mobile Engineer',
      company: 'Stripe',
      company_initial: '',
      location: 'Remote (US)',
      workplace_type: 'Remote',
      employment_type: 'Full-time',
      salary: '$210k - $250k',
      category: 'tech',
      tags: ['React Native', 'TypeScript'],
      card_variant: 'default',
      brand_color: '#635BFF',
      is_featured: true,
      interview_stages: [
        {
          stage_number: 1,
          title: 'Recruiter Screen',
          description: 'Culture & background fit',
          duration: '30m',
          color_variant: 'purple',
        },
      ],
      description: 'Build core mobile payments experiences.',
      requirements: ['5+ years TypeScript'],
      posted_at: '2026-12-01',
    });

    expect(job.id).toBe('42');
    expect(job.companyInitial).toBe('S');
    expect(job.workplaceType).toBe('Remote');
    expect(job.employmentType).toBe('Full-time');
    expect(job.brandColor).toBe('#635BFF');
    expect(job.isFeatured).toBe(true);
    expect(job.interviewStages).toEqual([
      {
        stageNumber: 1,
        title: 'Recruiter Screen',
        description: 'Culture & background fit',
        duration: '30m',
        colorVariant: 'purple',
      },
    ]);
  });

  it('maps CreateJobDto camelCase fields to snake_case API payload', () => {
    const payload = mapJobDtoToApiPayload({
      title: 'Frontend Lead',
      company: 'Linear',
      companyInitial: 'L',
      location: 'San Francisco, CA',
      workplaceType: 'Hybrid',
      employmentType: 'Full-time',
      salary: '$190k',
      category: 'tech',
      tags: ['React'],
      cardVariant: 'default',
      isFeatured: true,
      interviewStages: [
        {
          stageNumber: 1,
          title: 'Intro',
          description: 'Quick chat',
          colorVariant: 'lime',
        },
      ],
    });

    expect(payload).toEqual({
      title: 'Frontend Lead',
      company: 'Linear',
      company_initial: 'L',
      location: 'San Francisco, CA',
      workplace_type: 'Hybrid',
      employment_type: 'Full-time',
      salary: '$190k',
      category: 'tech',
      tags: ['React'],
      card_variant: 'default',
      is_featured: true,
      interview_stages: [
        {
          stage_number: 1,
          title: 'Intro',
          description: 'Quick chat',
          color_variant: 'lime',
        },
      ],
    });
  });
});
