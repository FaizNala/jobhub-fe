import { describe, expect, it } from 'bun:test';
import { mapApiPipelineItem, mapCreatePipelineDtoToPayload } from './pipeline.mapper';

describe('pipeline.mapper', () => {
  it('maps API pipeline item with preloaded vacancy into frontend PipelineItem', () => {
    const item = mapApiPipelineItem({
      id: 11,
      vacancy_id: 7,
      stage: 'interviewing',
      applied_date: 'Dec 02, 2026',
      next_interview_date: 'Dec 10, 2026',
      notes: ['Strong referral'],
      email_draft: {
        to: 'hr@vercel.com',
        subject: 'Follow-up',
        body: 'Looking forward to next steps.',
      },
      ats_score: 91,
      updated_at: '2026-12-07T08:00:00Z',
      vacancy: {
        id: 7,
        title: 'Backend Engineer',
        company: 'Vercel',
        company_initial: 'V',
        location: 'Remote',
        workplace_type: 'Remote',
        employment_type: 'Full-time',
        salary: '$180k',
        category: 'tech',
        tags: ['Go', 'Postgres'],
        card_variant: 'default',
      },
    });

    expect(item.id).toBe('11');
    expect(item.stage).toBe('interviewing');
    expect(item.appliedDate).toBe('Dec 02, 2026');
    expect(item.nextInterviewDate).toBe('Dec 10, 2026');
    expect(item.notes).toEqual(['Strong referral']);
    expect(item.emailDraft).toEqual({
      to: 'hr@vercel.com',
      subject: 'Follow-up',
      body: 'Looking forward to next steps.',
    });
    expect(item.atsScore).toBe(91);
    expect(item.job.id).toBe('7');
    expect(item.job.company).toBe('Vercel');
    expect(item.updatedAt).toBe(Date.parse('2026-12-07T08:00:00Z'));
  });

  it('maps CreatePipelineItemDto into vacancy_id payload', () => {
    const payload = mapCreatePipelineDtoToPayload({
      job: {
        id: '15',
        title: 'Fullstack Engineer',
        company: 'Supabase',
        companyInitial: 'S',
        location: 'Remote',
        workplaceType: 'Remote',
        employmentType: 'Full-time',
        salary: '$175k',
        category: 'tech',
        tags: ['TypeScript'],
        cardVariant: 'default',
        interviewStages: [],
      },
      stage: 'shortlisted',
      notes: ['Great DX stack'],
    });

    expect(payload).toEqual({
      vacancy_id: 15,
      job_id: 15,
      stage: 'shortlisted',
      notes: ['Great DX stack'],
    });
  });
});
