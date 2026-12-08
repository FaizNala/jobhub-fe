import { ApiRequestError, extractApiErrorMessage } from '@/services/api/api-utils';
import type {
  AuthSessionPayload,
  BackendAuthResultDto,
} from './auth.types';

export function mapAuthResult(raw: BackendAuthResultDto): AuthSessionPayload {
  return {
    token: raw.token,
    user: {
      id: String(raw.user.id),
      name: raw.user.name,
      email: raw.user.email,
      avatarUrl: raw.user.avatar_url ?? undefined,
      emailVerifiedAt: raw.user.email_verified_at ?? undefined,
      linkedProviders: Array.isArray(raw.user.linked_providers)
        ? raw.user.linked_providers
        : [],
    },
    subscription: raw.subscription
      ? {
          planSlug: raw.subscription.plan_slug,
          planName: raw.subscription.plan_name,
          status: raw.subscription.status,
          maxContextTokens: raw.subscription.max_context_tokens,
          currentPeriodStart: raw.subscription.current_period_start,
          currentPeriodEnd: raw.subscription.current_period_end,
        }
      : undefined,
    wallet: raw.wallet
      ? {
          monthlyAllowanceMicroUsd: raw.wallet.monthly_allowance_micro_usd,
          topupBalanceMicroUsd: raw.wallet.topup_balance_micro_usd,
          reservedMicroUsd: raw.wallet.reserved_micro_usd,
          availableMicroUsd: raw.wallet.available_micro_usd,
          availableCredits: raw.wallet.available_credits,
        }
      : undefined,
  };
}

const VALIDATION_COPY_MAP: [RegExp, string][] = [
  [/already been taken/i, 'This email is already registered. Try signing in instead.'],
  [/valid email/i, 'Please enter a valid email address.'],
  [/at least 8 characters/i, 'Password needs at least 8 characters.'],
];

const TECHNICAL_ERROR_PATTERN =
  /(cannot connect|timed out|failed to fetch|network|server_host|tailscale|sqlstate|not found|unauthorized|forbidden|internal server error|bad gateway|api request failed)/i;

export function formatAuthErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiRequestError) {
    if (err.status === 0) {
      return 'Unable to connect right now. Check your internet and try again.';
    }
    if (err.status === 401) {
      if (/google|token/i.test(err.message)) {
        return "Google sign-in couldn't be verified. Please try again.";
      }
      return "Email or password doesn't match.";
    }
    if (err.status === 429) {
      return 'Too many attempts. Please wait a moment and try again.';
    }
    if (err.status === 422) {
      const fieldMsg = extractApiErrorMessage(err, fallback);
      for (const [pattern, friendly] of VALIDATION_COPY_MAP) {
        if (pattern.test(fieldMsg)) {
          return friendly;
        }
      }
      return fieldMsg;
    }
    if (err.status >= 500) {
      return 'Sign-in service is briefly unavailable. Please try again.';
    }
  }

  const raw = extractApiErrorMessage(err, '');
  if (!raw || TECHNICAL_ERROR_PATTERN.test(raw)) {
    return fallback;
  }
  return raw;
}
