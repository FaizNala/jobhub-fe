import { describe, expect, it } from 'bun:test';
import { ApiRequestError } from '@/services/api/api-utils';
import {
  extractCvUpdateFromSteps,
  formatHunterErrorMessage,
  mapApiHunterExecutionOutcome,
  mapApiHunterSession,
  mapSendPromptDtoToPayload,
  parseSSEBuffer,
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
});
