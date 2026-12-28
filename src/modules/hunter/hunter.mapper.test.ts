import { describe, expect, it } from 'bun:test';
import { ApiRequestError } from '@/services/api/api-utils';
import {
  buildHunterMentionOptions,
  extractCvTailoredUpdatesFromSteps,
  extractCvUpdateFromSteps,
  extractMentionQuery,
  extractPipelineUpdatesFromSteps,
  formatHunterErrorMessage,
  formatHunterSessionTime,
  getLatestSuggestedPrompts,
  getStatusTickerSummary,
  isPreferencesOnlyCvUpdate,
  isTrivialPlanOnlySteps,
  mapApiFocusContext,
  mapApiHunterExecutionOutcome,
  mapApiHunterMessage,
  mapApiHunterSession,
  mapFocusContextToApiPayload,
  mapSendPromptDtoToPayload,
  parseSSEBuffer,
  parseUserMessageDisplay,
  resolveRefreshedActiveSessionId,
  stripMentionToken,
} from './hunter.mapper';

describe('hunter.mapper', () => {
  it('maps backend snake_case session, message, nested vacancies, and wallet snapshot', () => {
    const session = mapApiHunterSession({
      id: 14,
      title: 'Remote Go Roles',
      last_snippet: 'Found 2 active roles.',
      jobs_found_count: 2,
      created_at: '2026-12-08T10:00:00Z',
      updated_at: '2026-12-08T10:05:00Z',
    });

    expect(session).toEqual({
      id: '14',
      title: 'Remote Go Roles',
      lastSnippet: 'Found 2 active roles.',
      jobsFoundCount: 2,
      createdAt: Date.parse('2026-12-08T10:00:00Z'),
      updatedAt: Date.parse('2026-12-08T10:05:00Z'),
    });

    const outcome = mapApiHunterExecutionOutcome({
      message: {
        id: 88,
        role: 'agent',
        content: 'Found 1 Go role at CorePay.',
        created_at: '2026-12-08T10:05:00Z',
        steps: [{ id: 's1', label: 'Matched listings', status: 'completed', timestamp: 1700000000 }],
        jobs: [
          {
            id: 5,
            title: 'Staff Go Engineer',
            company: 'CorePay',
            location: 'Remote',
            workplace_type: 'Remote',
            employment_type: 'Full-time',
            salary: '$185k',
            category: 'tech',
            tags: ['Go'],
          },
        ],
        suggested_prompts: ['Compare CorePay compensation'],
      },
      wallet: {
        available_credits: 499,
        available_micro_usd: 499000,
      },
    });

    expect(outcome.message.jobs?.[0]?.id).toBe('5');
    expect(outcome.message.jobs?.[0]?.title).toBe('Staff Go Engineer');
    expect(outcome.message.jobs?.[0]?.workplaceType).toBe('Remote');
    expect(outcome.message.suggestedPrompts).toEqual(['Compare CorePay compensation']);
    expect(outcome.wallet?.availableCredits).toBe(499);

    expect(
      mapSendPromptDtoToPayload({
        sessionId: '14',
        prompt: 'Find Go roles',
        idempotencyKey: 'hunt-key-1',
      })
    ).toEqual({
      session_id: 14,
      prompt: 'Find Go roles',
      idempotency_key: 'hunt-key-1',
    });
  });

  it('parses incremental SSE frames and formats calm Hunter errors', () => {
    const first = parseSSEBuffer(
      'event: step\ndata: {"id":"s1","label":"Scanning"}\n\nevent: del'
    );
    expect(first.frames).toEqual([{ event: 'step', data: '{"id":"s1","label":"Scanning"}' }]);
    expect(first.rest).toBe('event: del');

    const second = parseSSEBuffer(first.rest + 'ta\ndata: {"text":"Hello"}\n\n');
    expect(second.frames).toEqual([{ event: 'delta', data: '{"text":"Hello"}' }]);
    expect(second.rest).toBe('');

    expect(formatHunterErrorMessage(new ApiRequestError(402, 'Insufficient credits'), 'Fallback')).toBe(
      'Not enough credits to run Hunter. No charge made.'
    );
    expect(formatHunterErrorMessage(new ApiRequestError(404, 'Not Found'), 'Fallback')).toBe(
      'Hunter is unavailable right now. Your credits are safe.'
    );
    expect(formatHunterErrorMessage(new ApiRequestError(502, 'Bad Gateway'), 'Fallback')).toBe(
      "Couldn't finish hunting right now. No credits were used."
    );
  });

  it('extracts CV Studio update metadata from Hunter step payload', () => {
    const outcome = mapApiHunterExecutionOutcome({
      message: {
        id: 92,
        role: 'agent',
        content: 'Updated your CV Studio profile cleanly.',
        steps: [
          {
            id: 'step-cv-update',
            label: 'Updated CV Studio profile',
            status: 'completed',
            timestamp: 1700000100,
            meta: {
              type: 'cv_updated',
              mode: 'merge',
              full_name: 'Nala Kusuma',
              headline: 'Senior Go Engineer',
              summary_items: ['Updated Headline', '+2 Experiences', '+5 Skills'],
            },
          },
        ],
      },
    });

    const cvMeta = extractCvUpdateFromSteps(outcome.message.steps);
    expect(cvMeta).toEqual({
      type: 'cv_updated',
      mode: 'merge',
      fullName: 'Nala Kusuma',
      headline: 'Senior Go Engineer',
      summaryItems: ['Updated Headline', '+2 Experiences', '+5 Skills'],
    });
  });

  it('extracts pipeline_updated steps, mutated domains, and focus context IDs', () => {
    const outcome = mapApiHunterExecutionOutcome({
      mutated: ['cv', 'pipeline'],
      message: {
        id: 95,
        role: 'agent',
        content: 'Updated Xendit in Tracker and saved email draft.',
        steps: [
          {
            id: 'step-tracker-update-15',
            label: 'Updated Application Tracker entry',
            status: 'completed',
            timestamp: 1700000200,
            meta: {
              type: 'pipeline_updated',
              action: 'updated',
              pipeline_item_id: 15,
              vacancy_id: 7,
              title: 'Backend Go Engineer',
              company: 'Xendit',
              stage: 'interviewing',
              summary_items: ['Stage: interviewing', 'Saved Email Draft'],
              email_draft: {
                to: 'talent@xendit.co',
                subject: 'Confirming Interview',
                body: 'Looking forward to Thursday.',
              },
            },
          },
        ],
      },
    });

    expect(outcome.mutated).toEqual(['cv', 'pipeline']);
    expect(extractPipelineUpdatesFromSteps(outcome.message.steps)).toEqual([
      {
        type: 'pipeline_updated',
        action: 'updated',
        pipelineItemId: '15',
        vacancyId: '7',
        title: 'Backend Go Engineer',
        company: 'Xendit',
        stage: 'interviewing',
        summaryItems: ['Stage: interviewing', 'Saved Email Draft'],
        emailDraft: {
          to: 'talent@xendit.co',
          subject: 'Confirming Interview',
          body: 'Looking forward to Thursday.',
        },
      },
    ]);

    expect(
      mapSendPromptDtoToPayload({
        sessionId: '14',
        prompt: 'Draft follow-up email',
        pipelineItemId: '15',
        vacancyId: '7',
      })
    ).toEqual({
      session_id: 14,
      prompt: 'Draft follow-up email',
      pipeline_item_id: 15,
      vacancy_id: 7,
    });
  });

  it('detects preferences-only CV update cards accurately', () => {
    expect(
      isPreferencesOnlyCvUpdate({
        type: 'cv_updated',
        mode: 'merge',
        summaryItems: ['Updated Preferences'],
      })
    ).toBe(true);

    expect(
      isPreferencesOnlyCvUpdate({
        type: 'cv_updated',
        mode: 'merge',
        summaryItems: ['Updated Preferences', '+2 Skills'],
      })
    ).toBe(false);

    expect(
      isPreferencesOnlyCvUpdate({
        type: 'cv_updated',
        mode: 'merge',
        summaryItems: ['Updated Headline'],
      })
    ).toBe(false);

    expect(
      isPreferencesOnlyCvUpdate({
        type: 'cv_updated',
        mode: 'merge',
        summaryItems: [],
      })
    ).toBe(false);
  });

  it('derives latest suggested prompts from the newest completed agent reply only', () => {
    const oldWelcome = {
      id: 'welcome',
      role: 'agent' as const,
      content: 'Welcome',
      timestamp: 1000,
      suggestedPrompts: ['Old suggestion'],
    };
    const userMsg = {
      id: 'u1',
      role: 'user' as const,
      content: 'hai',
      timestamp: 2000,
    };
    const plainReply = {
      id: 'a1',
      role: 'agent' as const,
      content: 'Halo! Ada yang bisa kubantu?',
      timestamp: 3000,
      suggestedPrompts: [],
    };
    const searchReply = {
      id: 'a2',
      role: 'agent' as const,
      content: 'Ketemu 2 lowongan.',
      timestamp: 4000,
      suggestedPrompts: ['Filter Remote roles'],
    };

    expect(getLatestSuggestedPrompts([oldWelcome, userMsg, plainReply], false)).toEqual([]);
    expect(getLatestSuggestedPrompts([oldWelcome, userMsg, searchReply], true)).toEqual([]);
    expect(
      getLatestSuggestedPrompts([oldWelcome, userMsg, { ...searchReply, isStreaming: true }], false)
    ).toEqual([]);
    expect(getLatestSuggestedPrompts([oldWelcome, userMsg, searchReply], false)).toEqual([
      'Filter Remote roles',
    ]);
  });

  it('identifies trivial plan-only steps and builds human activity summaries', () => {
    expect(isTrivialPlanOnlySteps([])).toBe(true);
    expect(
      isTrivialPlanOnlySteps([
        { id: 'step-plan', label: 'Planned career co-pilot actions', status: 'completed', timestamp: 1 },
      ])
    ).toBe(true);
    expect(
      isTrivialPlanOnlySteps([
        { id: 'step-intent', label: 'Planned career co-pilot actions', status: 'completed', timestamp: 1 },
      ])
    ).toBe(true);

    const searchSteps = [
      { id: 'step-plan', label: 'Planned career co-pilot actions', status: 'completed' as const, timestamp: 1 },
      { id: 'step-search', label: 'Matched 3 active openings', status: 'completed' as const, timestamp: 2 },
    ];
    expect(isTrivialPlanOnlySteps(searchSteps)).toBe(false);
    expect(getStatusTickerSummary(searchSteps, false)).toBe('Matched 3 active openings');

    const multiSteps = [
      ...searchSteps,
      {
        id: 'step-cv-update',
        label: 'Updated CV Studio profile',
        status: 'completed' as const,
        timestamp: 3,
        meta: { type: 'cv_updated', mode: 'merge', summary_items: ['+2 Skills'] },
      },
    ];
    expect(getStatusTickerSummary(multiSteps, false)).toBe('2 actions completed');
    expect(
      getStatusTickerSummary(
        [{ id: 'step-pdf', label: 'Reading resume PDF', status: 'running', timestamp: 4 }],
        true
      )
    ).toBe('Reading resume PDF');
    expect(
      getStatusTickerSummary(
        [
          { id: 's1', label: 'First failed', status: 'failed', timestamp: 1 },
          { id: 's2', label: 'Second failed', status: 'failed', timestamp: 2 },
        ],
        false
      )
    ).toBe('2 actions failed');
    expect(
      getStatusTickerSummary(
        [
          { id: 's1', label: 'Search ok', status: 'completed', timestamp: 1 },
          { id: 's2', label: 'Tailor failed', status: 'failed', timestamp: 2 },
        ],
        false
      )
    ).toBe('1 completed · 1 failed');
    // Aborted live scout where intent completed before search was marked failed.
    expect(
      getStatusTickerSummary(
        [
          { id: 'step-intent', label: 'Planned actions', status: 'completed', timestamp: 1 },
          { id: 'step-search', label: 'Scouting live job boards...', status: 'failed', timestamp: 2 },
        ],
        false
      )
    ).toBe('Scouting live job boards...');
  });

  it('maps pipeline removal events cleanly', () => {
    const steps = [
      {
        id: 'step-tracker-remove-19',
        label: 'Removed from Application Tracker',
        status: 'completed' as const,
        timestamp: 100,
        meta: {
          type: 'pipeline_updated',
          action: 'removed',
          pipeline_item_id: 19,
          vacancy_id: 8,
          title: 'Product Engineer',
          company: 'PayLabs',
          stage: 'archived',
          summary_items: ['Removed'],
        },
      },
    ];
    expect(extractPipelineUpdatesFromSteps(steps)).toEqual([
      {
        type: 'pipeline_updated',
        action: 'removed',
        pipelineItemId: '19',
        vacancyId: '8',
        title: 'Product Engineer',
        company: 'PayLabs',
        stage: 'archived',
        summaryItems: ['Removed'],
      },
    ]);
  });

  it('extracts @mention queries, builds prioritized context options, and parses user prefixes', () => {
    expect(extractMentionQuery('cek kecocokan @sigma')).toEqual({
      active: true,
      query: 'sigma',
      startIndex: 14,
    });
    expect(extractMentionQuery('email saya faiz@gmail.com')).toEqual({
      active: false,
      query: '',
      startIndex: -1,
    });
    expect(stripMentionToken('cek kecocokan @sigma', 14)).toBe('cek kecocokan ');

    const trackedJob = {
      id: '101',
      title: 'Backend Engineer',
      company: 'KirimPay',
      companyInitial: 'K',
      location: 'Jakarta',
      workplaceType: 'Hybrid' as const,
      employmentType: 'Full-time' as const,
      salary: 'Rp 25jt',
      category: 'tech' as const,
      tags: ['Go'],
      cardVariant: 'default' as const,
      interviewStages: [],
    };
    const otherJob = {
      id: '202',
      title: 'Frontend Lead',
      company: 'NusaTech',
      companyInitial: 'N',
      location: 'Remote',
      workplaceType: 'Remote' as const,
      employmentType: 'Full-time' as const,
      salary: 'Rp 22jt',
      category: 'tech' as const,
      tags: ['React'],
      cardVariant: 'default' as const,
      interviewStages: [],
    };

    const options = buildHunterMentionOptions(
      '',
      [{ id: '15', job: trackedJob, stage: 'shortlisted', notes: [], atsScore: 84, updatedAt: 1 }],
      [trackedJob, otherJob]
    );
    expect(options.map((o) => o.kind)).toEqual(['cv', 'pipeline', 'vacancy']);
    expect(options[1]?.pipelineItemId).toBe('15');
    expect(options[1]?.vacancyId).toBe('101');
    expect(options[1]?.badge).toBe('SHORTLISTED');

    const filtered = buildHunterMentionOptions(
      'kirim',
      [{ id: '15', job: trackedJob, stage: 'shortlisted', notes: [], atsScore: 84, updatedAt: 1 }],
      [trackedJob, otherJob]
    );
    expect(filtered.map((o) => o.id)).toEqual(['pipeline-15']);

    expect(
      parseUserMessageDisplay(
        '[Attached PDF: cv.pdf]\n[Focused Tracked Role: Backend Engineer @ KirimPay | pipeline_item_id=15, vacancy_id=101]\nBuatkan draft email'
      )
    ).toEqual({
      attachedPdfName: 'cv.pdf',
      focusedRoleLabel: 'Backend Engineer @ KirimPay',
      focusedCvLabel: null,
      bodyText: 'Buatkan draft email',
    });

    const mappedSess = mapApiHunterSession({
      id: 42,
      title: 'Staff Backend Engineer @ PayGrid',
      focus_context: {
        kind: 'pipeline',
        pipeline_item_id: 15,
        vacancy_id: 101,
        label: 'Backend Engineer @ KirimPay',
      },
    });
    expect(mappedSess.focusContext).toEqual({
      kind: 'pipeline',
      pipelineItemId: '15',
      vacancyId: '101',
      label: 'Backend Engineer @ KirimPay',
    });

    const mappedMsg = mapApiHunterMessage({
      id: 88,
      role: 'user',
      content: 'Cek kecocokanku dengan role ini',
      context_meta: {
        attachment_name: 'faiz-cv.pdf',
        focus: {
          kind: 'pipeline',
          pipeline_item_id: 15,
          vacancy_id: 101,
          label: 'Backend Engineer @ KirimPay',
        },
      },
    });
    expect(
      parseUserMessageDisplay(mappedMsg.content, mappedMsg)
    ).toEqual({
      attachedPdfName: 'faiz-cv.pdf',
      focusedRoleLabel: 'Backend Engineer @ KirimPay',
      focusedCvLabel: null,
      bodyText: 'Cek kecocokanku dengan role ini',
    });

    expect(
      mapFocusContextToApiPayload({
        kind: 'pipeline',
        pipelineItemId: '15',
        vacancyId: '101',
        label: 'Backend Engineer @ KirimPay',
      })
    ).toEqual({
      kind: 'pipeline',
      pipeline_item_id: 15,
      vacancy_id: 101,
      label: 'Backend Engineer @ KirimPay',
    });
  });

  it('extracts cv_tailored metadata and cv_updated cvDocumentId from steps', () => {
    const tailored = extractCvTailoredUpdatesFromSteps([
      {
        id: 'step-cv-tailor-5377',
        label: 'Tailored CV for Talentlytica',
        status: 'completed',
        timestamp: 1700000000,
        meta: {
          type: 'cv_tailored',
          cv_document_id: 42,
          vacancy_id: 5377,
          vacancy_title: 'Lead Project Associate',
          company: 'Talentlytica',
          ats_before: 42,
          ats_after: 78,
          verified: false,
          updated_existing: true,
          suggested_skills_to_confirm: ['Scrum', 'Jira'],
          unverified_claims: ['45%'],
        },
      },
    ]);

    expect(tailored).toEqual([
      {
        type: 'cv_tailored',
        cvDocumentId: '42',
        vacancyId: '5377',
        title: 'Lead Project Associate',
        company: 'Talentlytica',
        atsBefore: 42,
        atsAfter: 78,
        verified: false,
        updatedExisting: true,
        suggestedSkillsToConfirm: ['Scrum', 'Jira'],
        unverifiedClaims: ['45%'],
      },
    ]);

    const updated = extractCvUpdateFromSteps([
      {
        id: 'step-cv-doc-update-42-a',
        label: 'Updated Summary',
        status: 'completed',
        timestamp: 1700000000,
        meta: {
          type: 'cv_updated',
          cv_document_id: 42,
          mode: 'merge',
          summary_items: ['Updated Summary', 'Updated Headline'],
        },
      },
      {
        id: 'step-cv-doc-update-42',
        label: 'Updated Project Lead',
        status: 'completed',
        timestamp: 1700000001,
        meta: {
          type: 'cv_updated',
          cv_document_id: 42,
          mode: 'merge',
          summary_items: ['Updated Headline', '+3 Skills'],
        },
      },
    ]);
    expect(updated?.cvDocumentId).toBe('42');
    expect(updated?.summaryItems).toEqual(['Updated Summary', 'Updated Headline', '+3 Skills']);
  });

  it('preserves auditId and roleLabel in session focus context round-trip', () => {
    const focus = mapApiFocusContext({
      kind: 'dual',
      cv_document_id: 5,
      vacancy_id: 12,
      audit_id: 99,
      cv_label: 'Barista CV',
      role_label: 'Head Barista',
      label: 'Barista CV · Head Barista',
    });
    expect(focus?.auditId).toBe('99');
    expect(focus?.roleLabel).toBe('Head Barista');
    expect(mapFocusContextToApiPayload(focus)).toEqual({
      kind: 'dual',
      cv_document_id: 5,
      vacancy_id: 12,
      audit_id: 99,
      cv_label: 'Barista CV',
      role_label: 'Head Barista',
      label: 'Barista CV · Head Barista',
    });
  });

  it('resolves refreshed active session id without hijacking draft sessions', () => {
    const sessions = [
      { id: '10', title: 'Latest', createdAt: 1, updatedAt: 2, jobsFoundCount: 0 },
      { id: '9', title: 'Older', createdAt: 1, updatedAt: 1, jobsFoundCount: 0 },
    ];

    expect(
      resolveRefreshedActiveSessionId({
        sessions,
        activeSessionId: '',
        hasDraftSession: true,
      })
    ).toBe(null);

    expect(
      resolveRefreshedActiveSessionId({
        sessions,
        activeSessionId: '',
        hasDraftSession: false,
      })
    ).toBe(null);

    expect(
      resolveRefreshedActiveSessionId({
        sessions,
        activeSessionId: '9',
        hasDraftSession: false,
      })
    ).toBe(null);

    expect(
      resolveRefreshedActiveSessionId({
        sessions,
        activeSessionId: 'deleted-id',
        hasDraftSession: false,
      })
    ).toBe('10');

    expect(
      resolveRefreshedActiveSessionId({
        sessions,
        preferredId: 'deleted-preferred',
        activeSessionId: '9',
        hasDraftSession: false,
      })
    ).toBe('10');

    expect(
      resolveRefreshedActiveSessionId({
        sessions,
        preferredId: '9',
        activeSessionId: 'deleted-id',
        hasDraftSession: false,
      })
    ).toBe(null);
  });

  it('formats concise deterministic timestamps for session rows', () => {
    const now = new Date(2026, 11, 26, 14, 30, 0).getTime();
    const todayMorning = new Date(2026, 11, 26, 9, 5, 0).getTime();
    const yesterdayEvening = new Date(2026, 11, 25, 21, 45, 0).getTime();
    const earlierSameYear = new Date(2026, 11, 18, 12, 0, 0).getTime();
    const lastYear = new Date(2025, 0, 7, 10, 0, 0).getTime();

    expect(formatHunterSessionTime(0, now)).toBe('');
    expect(formatHunterSessionTime(todayMorning, now)).toBe('09:05');
    expect(formatHunterSessionTime(yesterdayEvening, now)).toBe('21:45');
    expect(formatHunterSessionTime(earlierSameYear, now)).toBe('Dec 18');
    expect(formatHunterSessionTime(lastYear, now)).toBe('Jan 7, 2025');
  });
});
