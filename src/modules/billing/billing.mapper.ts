import { camelize, parseApiTimestamp, snakize } from '@/services/api/api-utils';
import type { SubscriptionView, WalletView } from '@/modules/auth/auth.types';
import type {
  BillingPlan,
  CreateCheckoutDto,
  CreditLedgerEntry,
  PaymentTransaction,
  TopupPackage,
  WalletSnapshot,
} from './billing.types';

const MICRO_USD_PER_CREDIT = 1000;

export function formatUsdFromCents(cents: number, currency = 'USD'): string {
  const dollars = cents / 100;
  if (currency.toUpperCase() === 'USD') {
    return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
  }
  return `${dollars.toFixed(2)} ${currency.toUpperCase()}`;
}

export function mapApiPlan(raw: Record<string, unknown>): BillingPlan {
  const data = camelize<Partial<BillingPlan>>(raw);
  return {
    id: String(data.id ?? ''),
    slug: data.slug ?? '',
    name: data.name ?? '',
    priceCents: data.priceCents ?? 0,
    currency: data.currency ?? 'USD',
    description: data.description,
    features: Array.isArray(data.features) ? data.features : [],
    monthlyAllowanceMicroUsd: data.monthlyAllowanceMicroUsd ?? 0,
    maxContextTokens: data.maxContextTokens ?? 16000,
    isActive: data.isActive ?? true,
  };
}

export function mapApiTopupPackage(raw: Record<string, unknown>): TopupPackage {
  const data = camelize<Partial<TopupPackage>>(raw);
  const micro = data.creditMicroUsd ?? 0;
  return {
    id: String(data.id ?? ''),
    slug: data.slug ?? '',
    name: data.name ?? '',
    description: data.description,
    priceCents: data.priceCents ?? 0,
    currency: data.currency ?? 'USD',
    creditMicroUsd: micro,
    credits: Math.floor(micro / MICRO_USD_PER_CREDIT),
    isActive: data.isActive ?? true,
    sortOrder: data.sortOrder ?? 0,
  };
}

export function mapApiWalletSnapshot(raw: Record<string, unknown>): WalletSnapshot {
  const data = camelize<{ subscription?: SubscriptionView; wallet?: WalletView }>(raw);
  return {
    subscription: data.subscription,
    wallet: data.wallet,
  };
}

export function mapApiLedgerEntry(
  raw: Record<string, unknown> & { created_at?: string | number | null }
): CreditLedgerEntry {
  const data = camelize<Partial<CreditLedgerEntry>>(raw);
  const deltaMicro = data.deltaMicroUsd ?? 0;
  return {
    id: String(data.id ?? ''),
    bucket: data.bucket ?? 'topup_balance',
    deltaMicroUsd: deltaMicro,
    deltaCredits: Math.trunc(deltaMicro / MICRO_USD_PER_CREDIT),
    balanceAfterMicroUsd: data.balanceAfterMicroUsd ?? 0,
    entryType: data.entryType ?? '',
    referenceType: data.referenceType ?? '',
    referenceId: data.referenceId ?? '',
    createdAt: parseApiTimestamp(raw.created_at),
  };
}

export function mapApiPaymentTransaction(
  raw: Record<string, unknown> & { created_at?: string | number | null }
): PaymentTransaction {
  const data = camelize<Partial<PaymentTransaction>>(raw);
  return {
    id: String(data.id ?? ''),
    kind: data.kind ?? 'topup',
    targetId: String(data.targetId ?? ''),
    provider: data.provider ?? 'sandbox',
    externalOrderId: data.externalOrderId ?? '',
    idempotencyKey: data.idempotencyKey ?? '',
    amountCents: data.amountCents ?? 0,
    currency: data.currency ?? 'USD',
    status: data.status ?? 'pending',
    checkoutUrl: data.checkoutUrl,
    paidAt: data.paidAt,
    createdAt: parseApiTimestamp(raw.created_at),
  };
}

export function mapCheckoutDtoToPayload(dto: CreateCheckoutDto): Record<string, unknown> {
  return snakize(dto) as Record<string, unknown>;
}

function toTitleCase(input: string): string {
  return input
    .trim()
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function formatLedgerEntryTitle(
  entry: Pick<CreditLedgerEntry, 'entryType' | 'referenceType'>
): string {
  const entryType = (entry.entryType ?? '').trim().toLowerCase();
  const refType = (entry.referenceType ?? '').trim().toLowerCase();

  if (entryType === 'ai_spend' || entryType.startsWith('ai_spend')) {
    if (refType === 'cv_audit') return 'Deep CV Audit';
    if (refType === 'cv_tailor') return 'Tailor CV';
    if (refType === 'hunter_prompt') return 'Hunter AI';
    if (refType === 'pipeline_email_draft') return 'Email Draft';
    return 'AI Usage';
  }

  if (entryType === 'topup' || entryType === 'topup_credit') {
    return 'Credit Top-Up';
  }
  if (
    entryType === 'monthly_grant' ||
    entryType === 'subscription_grant' ||
    entryType === 'plan_grant'
  ) {
    return 'Monthly Plan Credits';
  }
  if (entryType === 'refund' || entryType === 'ai_refund') {
    return 'Credit Refund';
  }

  return entryType ? toTitleCase(entryType) : 'Credit Activity';
}

export function formatLedgerBucketLabel(bucket: string): string {
  const normalized = (bucket ?? '').trim().toLowerCase();
  if (normalized === 'monthly_allowance') return 'Monthly allowance';
  if (normalized === 'topup_balance') return 'Top-up credits';
  return 'Credits';
}

export function formatLedgerDate(timestamp: number): string {
  if (!timestamp || !Number.isFinite(timestamp)) return '';
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatBillingFeatureLabel(feature: string): string {
  const trimmed = (feature ?? '').trim();
  if (/^\$5 monthly AI credit allowance$/i.test(trimmed)) {
    return '5,000 monthly AI credits included';
  }
  if (/^64k context window$/i.test(trimmed)) {
    return 'Extended context for long CVs & job descriptions';
  }
  if (/^Kanban pipeline tracker$/i.test(trimmed)) {
    return 'Application pipeline tracker';
  }
  return trimmed;
}

export function formatShortRenewalDate(iso?: string): string {
  if (!iso || !iso.trim()) return '';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(ts));
}
