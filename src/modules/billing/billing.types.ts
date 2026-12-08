import type { SubscriptionView, WalletView } from '@/modules/auth/auth.types';

export interface BillingPlan {
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  currency: string;
  description?: string;
  features: string[];
  monthlyAllowanceMicroUsd: number;
  maxContextTokens: number;
  isActive: boolean;
}

export interface TopupPackage {
  id: string;
  slug: string;
  name: string;
  description?: string;
  priceCents: number;
  currency: string;
  creditMicroUsd: number;
  credits: number;
  isActive: boolean;
  sortOrder: number;
}

export interface WalletSnapshot {
  subscription?: SubscriptionView;
  wallet?: WalletView;
}

export interface CreditLedgerEntry {
  id: string;
  bucket: 'monthly_allowance' | 'topup_balance' | string;
  deltaMicroUsd: number;
  deltaCredits: number;
  balanceAfterMicroUsd: number;
  entryType: string;
  referenceType: string;
  referenceId: string;
  createdAt: number;
}

export interface PaymentTransaction {
  id: string;
  kind: 'topup' | 'subscription' | string;
  targetId: string;
  provider: string;
  externalOrderId: string;
  idempotencyKey: string;
  amountCents: number;
  currency: string;
  status: 'pending' | 'paid' | 'failed' | 'expired' | string;
  checkoutUrl?: string;
  paidAt?: string;
  createdAt: number;
}

export interface CreateCheckoutDto {
  kind: 'topup' | 'subscription';
  targetSlug: string;
  idempotencyKey?: string;
}
