import { describe, expect, it } from 'bun:test';
import {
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
});
