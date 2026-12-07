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
