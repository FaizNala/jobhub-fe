import { describe, expect, it } from 'bun:test';
import { ApiRequestError, extractApiErrorMessage } from '../../services/api/api-client';
import { mapAuthResult } from './auth.mapper';

describe('mapAuthResult', () => {
  it('maps snake_case backend payload with numeric ID, subscription, and wallet', () => {
    const mapped = mapAuthResult({
      token: 'secret-token',
      user: {
        id: 42,
        name: 'Faiz Nala',
        email: 'faiz@example.com',
        avatar_url: 'https://example.com/avatar.png',
        email_verified_at: '2026-12-07T08:00:00Z',
        linked_providers: ['google'],
      },
      subscription: {
        plan_slug: 'free',
        plan_name: 'Free',
        status: 'active',
        max_context_tokens: 16000,
        current_period_start: '2026-12-07T00:00:00Z',
        current_period_end: '2027-01-07T00:00:00Z',
      },
      wallet: {
        monthly_allowance_micro_usd: 0,
        topup_balance_micro_usd: 250000,
        reserved_micro_usd: 50000,
        available_micro_usd: 200000,
        available_credits: 200,
      },
    });

    expect(mapped.token).toBe('secret-token');
    expect(mapped.user).toEqual({
      id: '42',
      name: 'Faiz Nala',
      email: 'faiz@example.com',
      avatarUrl: 'https://example.com/avatar.png',
      emailVerifiedAt: '2026-12-07T08:00:00Z',
      linkedProviders: ['google'],
    });
    expect(mapped.subscription).toEqual({
      planSlug: 'free',
      planName: 'Free',
      status: 'active',
      maxContextTokens: 16000,
      currentPeriodStart: '2026-12-07T00:00:00Z',
      currentPeriodEnd: '2027-01-07T00:00:00Z',
    });
    expect(mapped.wallet).toEqual({
      monthlyAllowanceMicroUsd: 0,
      topupBalanceMicroUsd: 250000,
      reservedMicroUsd: 50000,
      availableMicroUsd: 200000,
      availableCredits: 200,
    });
  });

  it('normalizes nullable fields cleanly when subscription and wallet are absent', () => {
    const mapped = mapAuthResult({
      user: {
        id: 7,
        name: 'Guest',
        email: 'guest@example.com',
        avatar_url: null,
        email_verified_at: null,
        linked_providers: null,
      },
    });

    expect(mapped.user.avatarUrl).toBe(undefined);
    expect(mapped.user.emailVerifiedAt).toBe(undefined);
    expect(mapped.user.linkedProviders).toEqual([]);
    expect(mapped.subscription).toBe(undefined);
    expect(mapped.wallet).toBe(undefined);
  });
});

describe('extractApiErrorMessage', () => {
  it('prefers first Laravel 422 field validation message when present', () => {
    const err = new ApiRequestError(
      422,
      'Validation failed.',
      undefined,
      { email: ['The email has already been taken.'] }
    );

    expect(extractApiErrorMessage(err)).toBe('The email has already been taken.');
  });

  it('falls back to error message or provided fallback string', () => {
    const err = new ApiRequestError(429, 'Too Many Requests.');
    expect(extractApiErrorMessage(err)).toBe('Too Many Requests.');
    expect(extractApiErrorMessage(null, 'Fallback message')).toBe('Fallback message');
  });
});
