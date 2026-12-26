import { describe, expect, it } from 'bun:test';
import { mapApiVacancyToJob, mapJobDtoToApiPayload } from './vacancies.mapper';

describe('vacancies.mapper', () => {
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

  it('keeps valid HTTP(S) raw_url and strips unsafe URIs', () => {
    const safeJob = mapApiVacancyToJob({
      id: 101,
      title: 'Staff Engineer',
      company: 'Stripe',
      raw_url: '  https://boards.greenhouse.io/stripe/jobs/101  ',
    });
    expect(safeJob.rawUrl).toBe('https://boards.greenhouse.io/stripe/jobs/101');

    const unsafeJob = mapApiVacancyToJob({
      id: 102,
      title: 'Staff Engineer',
      company: 'Stripe',
      raw_url: 'javascript:alert(1)',
    });
    expect(unsafeJob.rawUrl).toBe(undefined);
  });

  it('maps broader categories, Internship employment, country_code, and structured salary', () => {
    const indoJob = mapApiVacancyToJob({
      id: 201,
      title: 'Digital Marketing Intern',
      company: 'KopiLokal',
      location: 'Jakarta Selatan',
      workplace_type: 'Hybrid',
      employment_type: 'Internship',
      salary: 'Rp 5jt - 8jt/mo',
      salary_min: 5000000,
      salary_max: 8000000,
      salary_currency: 'IDR',
      salary_period: 'monthly',
      country_code: 'id',
      apply_email: 'talent@kopilokal.id',
      category: 'marketing',
    });

    expect(indoJob.category).toBe('marketing');
    expect(indoJob.employmentType).toBe('Internship');
    expect(indoJob.countryCode).toBe('ID');
    expect(indoJob.salaryMin).toBe(5000000);
    expect(indoJob.salaryMax).toBe(8000000);
    expect(indoJob.salaryCurrency).toBe('IDR');
    expect(indoJob.salaryPeriod).toBe('monthly');
    expect(indoJob.applyEmail).toBe('talent@kopilokal.id');

    const unknownCat = mapApiVacancyToJob({
      id: 202,
      title: 'Front Office Coordinator',
      company: 'Klinik',
      category: 'hospitality',
    });
    expect(unknownCat.category).toBe('general');
  });

  it('sanitizes non-numeric perks copy in salary display to Competitive', () => {
    const perksSalaryJob = mapApiVacancyToJob({
      id: 203,
      title: 'Project Lead (Data Centre)',
      company: 'Cushman & Wakefield',
      salary: 'Corporate perks, wellness & growth opportunities.',
    });
    expect(perksSalaryJob.salary).toBe('Competitive');

    const numericSalaryJob = mapApiVacancyToJob({
      id: 204,
      title: 'Backend Engineer',
      company: 'TechCo',
      salary: 'Rp 10jt + Bonus',
    });
    expect(numericSalaryJob.salary).toBe('Rp 10jt + Bonus');
  });

  it('compacts verbose IDR monthly salary ranges cleanly', () => {
    const verboseJob = mapApiVacancyToJob({
      id: 205,
      title: 'Fullstack DX Application Engineer',
      company: 'RGF HR Agent Recruitment',
      salary: 'Rp 13.333.333 \u2013 Rp 20.000.000 per month',
    });
    expect(verboseJob.salary).toBe('Rp 13.3jt - 20jt/mo');

    const compactJob = mapApiVacancyToJob({
      id: 206,
      title: 'Software Engineer',
      company: 'Acme',
      salary: 'Rp 8jt - 12jt/mo',
    });
    expect(compactJob.salary).toBe('Rp 8jt - 12jt/mo');
  });
});
