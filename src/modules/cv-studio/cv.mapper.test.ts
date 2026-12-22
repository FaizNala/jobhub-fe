import { describe, expect, it } from 'bun:test';
import {
  dedupeEntryIds,
  mapApiATSMatchToResult,
  mapApiAuditDashboard,
  mapApiAuditExecutionOutcome,
  mapApiProfileToCandidateProfile,
  mapCalculateATSDtoToPayload,
  mapRunCvAuditDtoToPayload,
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

  it('maps AI audit dashboard, execution outcome, and request payload accurately', () => {
    const dashboard = mapApiAuditDashboard({
      audits: [
        {
          id: 42,
          vacancy_id: 7,
          tier: 'deep',
          model_used: 'anthropic/claude-3.5-sonnet',
          cost_micro_usd: 2500,
          prompt_tokens: 900,
          completion_tokens: 300,
          cached_tokens: 150,
          created_at: '2026-12-08T08:00:00Z',
          result: {
            overall_score: 86,
            summary: 'Strong systems ownership.',
            strengths: ['Led Go billing refactor'],
            gaps: ['Missing p99 latency targets'],
            missing_keywords: ['OpenTelemetry'],
            bullet_rewrites: [
              {
                section: 'Experience',
                original: 'Worked on API performance.',
                suggested: 'Cut p95 API latency by 42% using PostgreSQL partial indexes.',
                reason: 'Quantifies impact cleanly.',
              },
            ],
          },
        },
      ],
      meta: {
        tier: 'deep',
        estimated_credits: 12,
        available_credits: 5000,
        ai_configured: true,
      },
    });

    expect(dashboard.meta).toEqual({
      tier: 'deep',
      estimatedCredits: 12,
      availableCredits: 5000,
      aiConfigured: true,
    });
    expect(dashboard.audits[0]).toEqual({
      id: '42',
      vacancyId: '7',
      tier: 'deep',
      modelUsed: 'anthropic/claude-3.5-sonnet',
      promptTokens: 900,
      completionTokens: 300,
      cachedTokens: 150,
      costCredits: 3,
      createdAt: Date.parse('2026-12-08T08:00:00Z'),
      result: {
        overallScore: 86,
        summary: 'Strong systems ownership.',
        strengths: ['Led Go billing refactor'],
        gaps: ['Missing p99 latency targets'],
        missingKeywords: ['OpenTelemetry'],
        bulletRewrites: [
          {
            section: 'Experience',
            original: 'Worked on API performance.',
            suggested: 'Cut p95 API latency by 42% using PostgreSQL partial indexes.',
            reason: 'Quantifies impact cleanly.',
          },
        ],
      },
    });

    const outcome = mapApiAuditExecutionOutcome(
      {
        audit: {
          id: 43,
          vacancy_id: null,
          tier: 'standard',
          model_used: 'openai/gpt-4o-mini',
          cost_micro_usd: 625,
          result: { overall_score: 79, summary: 'Solid core skills.' },
        },
        wallet: {
          available_credits: 4999,
          available_micro_usd: 4999000,
        },
      },
      true
    );

    expect(outcome.replayed).toBe(true);
    expect(outcome.audit.vacancyId).toBe(null);
    expect(outcome.audit.costCredits).toBe(1);
    expect(outcome.wallet?.availableCredits).toBe(4999);

    expect(
      mapRunCvAuditDtoToPayload({
        vacancyId: '19',
        cvDocumentId: '7',
        idempotencyKey: 'key-1',
      })
    ).toEqual({
      vacancy_id: 19,
      cv_document_id: 7,
      idempotency_key: 'key-1',
    });
    expect(mapRunCvAuditDtoToPayload({})).toEqual({});
  });

  it('deduplicates colliding or blank CV entry IDs while preserving first occurrence', () => {
    const deduped = dedupeEntryIds(
      [
        { id: 'ai-exp-1', role: 'A' },
        { id: 'ai-exp-2', role: 'B' },
        { id: 'ai-exp-2', role: 'C' },
        { id: '', role: 'D' },
      ],
      'exp'
    );
    const ids = deduped.map((item) => item.id);
    expect(ids[0]).toBe('ai-exp-1');
    expect(ids[1]).toBe('ai-exp-2');
    expect(new Set(ids).size).toBe(4);
    expect(ids.every((id) => id.length > 0)).toBe(true);
  });
});
