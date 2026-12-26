import { describe, expect, it } from 'bun:test';
import {
  formatBillingFeatureLabel,
  formatLedgerBucketLabel,
  formatLedgerDate,
  formatLedgerEntryTitle,
  formatShortRenewalDate,
  formatUsdFromCents,
  mapApiLedgerEntry,
  mapApiPaymentTransaction,
  mapApiPlan,
  mapApiTopupPackage,
  mapApiWalletSnapshot,
  mapCheckoutDtoToPayload,
} from './billing.mapper';

describe('billing.mapper', () => {
  it('maps subscription plans, topup packages, and wallet snapshot cleanly', () => {
    const plan = mapApiPlan({
      id: 2,
      slug: 'pro',
      name: 'Pro',
      price_cents: 1900,
      currency: 'USD',
      features: ['$5 monthly AI credit allowance'],
      monthly_allowance_micro_usd: 5000000,
      max_context_tokens: 64000,
      is_active: true,
    });
    expect(plan.id).toBe('2');
    expect(plan.priceCents).toBe(1900);
    expect(plan.features).toEqual(['$5 monthly AI credit allowance']);
    expect(formatUsdFromCents(plan.priceCents)).toBe('$19');

    const pkg = mapApiTopupPackage({
      id: 1,
      slug: 'starter-pack',
      name: 'Starter Pack',
      price_cents: 500,
      currency: 'USD',
      credit_micro_usd: 5000000,
      is_active: true,
      sort_order: 1,
    });
    expect(pkg.credits).toBe(5000);

    const snapshot = mapApiWalletSnapshot({
      subscription: {
        plan_slug: 'pro',
        plan_name: 'Pro',
        status: 'active',
        max_context_tokens: 64000,
        current_period_start: '2026-12-01T00:00:00Z',
        current_period_end: '2027-01-01T00:00:00Z',
      },
      wallet: {
        monthly_allowance_micro_usd: 5000000,
        topup_balance_micro_usd: 0,
        reserved_micro_usd: 0,
        available_micro_usd: 5000000,
        available_credits: 5000,
      },
    });
    expect(snapshot.subscription?.planSlug).toBe('pro');
    expect(snapshot.wallet?.availableCredits).toBe(5000);
  });

  it('maps ledger entries, payment transactions, and checkout payload', () => {
    const entry = mapApiLedgerEntry({
      id: 9,
      bucket: 'topup_balance',
      delta_micro_usd: 5000000,
      balance_after_micro_usd: 5000000,
      entry_type: 'topup',
      reference_type: 'payment_transaction',
      reference_id: 'jh_topup_1',
      created_at: '2026-12-07T10:00:00Z',
    });
    expect(entry.deltaCredits).toBe(5000);
    expect(entry.entryType).toBe('topup');

    const tx = mapApiPaymentTransaction({
      id: 3,
      kind: 'topup',
      target_id: 1,
      provider: 'sandbox',
      external_order_id: 'jh_topup_1',
      idempotency_key: 'idem-1',
      amount_cents: 500,
      currency: 'USD',
      status: 'pending',
      checkout_url: 'https://sandbox.jobhub.local/checkout/jh_topup_1',
      created_at: '2026-12-07T10:00:00Z',
    });
    expect(tx.externalOrderId).toBe('jh_topup_1');
    expect(tx.checkoutUrl).toBe('https://sandbox.jobhub.local/checkout/jh_topup_1');

    expect(
      mapCheckoutDtoToPayload({
        kind: 'topup',
        targetSlug: 'starter-pack',
        idempotencyKey: 'idem-1',
      })
    ).toEqual({
      kind: 'topup',
      target_slug: 'starter-pack',
      idempotency_key: 'idem-1',
    });
  });

  it('formats ledger titles, buckets, dates, plan features, and renewal dates', () => {
    expect(
      formatLedgerEntryTitle({ entryType: 'ai_spend', referenceType: 'cv_audit' })
    ).toBe('Deep CV Audit');
    expect(
      formatLedgerEntryTitle({ entryType: 'ai_spend', referenceType: 'cv_tailor' })
    ).toBe('Tailor CV');
    expect(
      formatLedgerEntryTitle({ entryType: 'ai_spend', referenceType: 'hunter_prompt' })
    ).toBe('Hunter AI');
    expect(
      formatLedgerEntryTitle({
        entryType: 'ai_spend',
        referenceType: 'pipeline_email_draft',
      })
    ).toBe('Email Draft');
    expect(formatLedgerEntryTitle({ entryType: 'topup', referenceType: 'payment' })).toBe(
      'Credit Top-Up'
    );
    expect(
      formatLedgerEntryTitle({ entryType: 'monthly_grant', referenceType: 'sub' })
    ).toBe('Monthly Plan Credits');
    expect(formatLedgerEntryTitle({ entryType: 'refund', referenceType: 'job' })).toBe(
      'Credit Refund'
    );
    expect(formatLedgerEntryTitle({ entryType: 'custom_adjustment', referenceType: '' })).toBe(
      'Custom Adjustment'
    );

    expect(formatLedgerBucketLabel('monthly_allowance')).toBe('Monthly allowance');
    expect(formatLedgerBucketLabel('topup_balance')).toBe('Top-up credits');
    expect(formatLedgerBucketLabel('other')).toBe('Credits');

    expect(formatLedgerDate(0)).toBe('');
    expect(formatLedgerDate(Date.parse('2026-12-26T02:15:00Z')).length > 0).toBe(true);

    expect(formatBillingFeatureLabel('$5 monthly AI credit allowance')).toBe(
      '5,000 monthly AI credits included'
    );
    expect(formatBillingFeatureLabel('64k context window')).toBe(
      'Extended context for long CVs & job descriptions'
    );
    expect(formatBillingFeatureLabel('Kanban pipeline tracker')).toBe(
      'Application pipeline tracker'
    );
    expect(formatBillingFeatureLabel('Priority support')).toBe('Priority support');

    expect(formatShortRenewalDate('2027-01-15T00:00:00Z')).toBe('Jan 15');
    expect(formatShortRenewalDate('')).toBe('');
    expect(formatShortRenewalDate('not-a-date')).toBe('');
  });
});
