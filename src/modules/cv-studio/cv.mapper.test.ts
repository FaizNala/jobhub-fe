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

  it('preserves audit scoping, staleness, snapshot labels, and rewrite grounding fields', () => {
    const dashboard = mapApiAuditDashboard({
      audits: [
        {
          id: 99,
          vacancy_id: 12,
          cv_document_id: 5,
          cv_version: 2,
          cv_title: 'Barista CV',
          vacancy_title: 'Head Barista',
          vacancy_company: 'Kopi Pagi',
          current_cv_version: 3,
          cv_kind: 'base',
          is_stale: true,
          can_apply: true,
          is_vacancy_active: false,
          tier: 'standard',
          result: {
            overall_score: 74,
            summary: 'Needs stronger calibration notes.',
            bullet_rewrites: [
              {
                section: 'Experience',
                target_type: 'experience',
                source_id: 'exp-1',
                bullet_index: 0,
                original: 'Made coffee.',
                suggested: 'Prepared 120 espresso orders daily.',
                reason: 'Adds clarity.',
                verified: false,
                unverified_claims: ['120'],
              },
            ],
          },
        },
      ],
    });

    const a = dashboard.audits[0];
    expect(a.cvDocumentId).toBe('5');
    expect(a.cvVersion).toBe(2);
    expect(a.currentCvVersion).toBe(3);
    expect(a.cvTitle).toBe('Barista CV');
    expect(a.vacancyTitle).toBe('Head Barista');
    expect(a.vacancyCompany).toBe('Kopi Pagi');
    expect(a.isStale).toBe(true);
    expect(a.canApply).toBe(true);
    expect(a.isVacancyActive).toBe(false);
    expect(a.result.bulletRewrites[0].sourceId).toBe('exp-1');
    expect(a.result.bulletRewrites[0].bulletIndex).toBe(0);
    expect(a.result.bulletRewrites[0].unverifiedClaims).toEqual(['120']);
  });

  it('maps Fase C / Tahap 3 audit rubric and smart-staleness fields only when present', () => {
    const dashboard = mapApiAuditDashboard({
      audits: [
        {
          id: 21,
          applied_indices: [0, 2],
          applied_cv_version: 4,
          tier: 'standard',
          result: {
            overall_score: 84,
            baseline_score: 79,
            score_mode: 'vacancy_match',
            rubric_version: 'cv_audit_v1',
            deterministic_score: 82,
            semantic_score: 86,
            detected_issues: ['short_summary: Summary is shorter than 40 characters.'],
            summary: 'Solid match.',
          },
        },
        {
          id: 22,
          tier: 'standard',
          result: {
            overall_score: 70,
            summary: 'Legacy audit.',
          },
        },
      ],
    });

    const modern = dashboard.audits[0];
    expect(modern.appliedIndices).toEqual([0, 2]);
    expect(modern.appliedCvVersion).toBe(4);
    expect(modern.result.baselineScore).toBe(79);
    expect(modern.result.scoreMode).toBe('vacancy_match');
    expect(modern.result.rubricVersion).toBe('cv_audit_v1');
    expect(modern.result.deterministicScore).toBe(82);
    expect(modern.result.semanticScore).toBe(86);
    expect(modern.result.detectedIssues).toEqual(['short_summary: Summary is shorter than 40 characters.']);

    const legacy = dashboard.audits[1];
    expect('appliedIndices' in legacy).toBe(false);
    expect('appliedCvVersion' in legacy).toBe(false);
    expect('rubricVersion' in legacy.result).toBe(false);
    expect('deterministicScore' in legacy.result).toBe(false);
  });
});
