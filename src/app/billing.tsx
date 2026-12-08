import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronLeft,
  Coins,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react-native';
import { Body, Display, Heading, Label, Text } from '@/components/atoms/typography';
import { Colors, ControlPresets, Layout, Radius, SurfacePresets } from '@/constants/theme';
import {
  formatUsdFromCents,
  PaymentTransaction,
  useBillingLedger,
  useBillingPlans,
  useCheckout,
  useTopupPackages,
  useWallet,
} from '@/modules/billing';

export default function BillingScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 768;

  const { plans, isLoading: isPlansLoading } = useBillingPlans();
  const { packages, isLoading: isPackagesLoading } = useTopupPackages();
  const {
    subscription,
    wallet,
    isLoading: isWalletLoading,
    isRefetching,
    error: walletError,
    refresh: refreshWallet,
  } = useWallet();
  const {
    entries,
    isLoading: isLedgerLoading,
    error: ledgerError,
    refresh: refreshLedger,
  } = useBillingLedger();
  const {
    isPending: isCheckingOut,
    error: checkoutError,
    createCheckout,
    reset: resetCheckoutError,
  } = useCheckout();

  const [activeOrder, setActiveOrder] = useState<PaymentTransaction | null>(null);
  const [pendingSlug, setPendingSlug] = useState<string | null>(null);

  const handleStartCheckout = async (kind: 'topup' | 'subscription', targetSlug: string) => {
    if (isCheckingOut) return;
    resetCheckoutError();
    setPendingSlug(targetSlug);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    try {
      const tx = await createCheckout({ kind, targetSlug });
      setActiveOrder(tx);
    } catch {
      // Handled inline via checkoutError
    } finally {
      setPendingSlug(null);
    }
  };

  const handleOpenCheckoutUrl = async (url?: string) => {
    if (!url) return;
    if (url.startsWith('https://sandbox.jobhub.local')) {
      return;
    }
    await WebBrowser.openBrowserAsync(url).catch(() => {});
  };

  const handleRefreshAll = () => {
    Promise.all([refreshWallet(), refreshLedger()]).catch(() => {});
  };

  const monthlyCredits = Math.floor((wallet?.monthlyAllowanceMicroUsd ?? 0) / 1000);
  const topupCredits = Math.floor((wallet?.topupBalanceMicroUsd ?? 0) / 1000);
  const reservedCredits = Math.floor((wallet?.reservedMicroUsd ?? 0) / 1000);
  const availableCredits = wallet?.availableCredits ?? 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        <View style={[styles.container, isWide && styles.containerWide]}>
          <View style={styles.topBar}>
            <Pressable
              onPress={() => router.back()}
              style={(state) => [
                styles.backBtn,
                state.pressed && styles.pressedFade,
                Platform.OS === 'web' && (state as { focused?: boolean }).focused
                  ? styles.webFocusRing
                  : null,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Back to profile">
              <ChevronLeft size={18} color="#121212" />
              <Text style={styles.backText}>Profile</Text>
            </Pressable>

            <Pressable
              onPress={handleRefreshAll}
              disabled={isRefetching}
              style={(state) => [
                styles.refreshBtn,
                state.pressed && styles.pressedFade,
                Platform.OS === 'web' && (state as { focused?: boolean }).focused
                  ? styles.webFocusRing
                  : null,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Refresh wallet balances">
              {isRefetching ? (
                <ActivityIndicator size="small" color="#121212" />
              ) : (
                <RefreshCw size={15} color="#121212" />
              )}
              <Label style={styles.refreshLabel}>SYNC</Label>
            </Pressable>
          </View>

          <View style={styles.header}>
            <Label style={styles.eyebrow}>WALLET & SUBSCRIPTION</Label>
            <Display style={styles.title}>CREDITS & BILLING</Display>
          </View>

          {isWalletLoading && !wallet ? (
            <View style={styles.stateCard} accessibilityLiveRegion="polite">
              <ActivityIndicator size="small" color="#121212" />
              <Body style={styles.stateText}>Loading credit wallet...</Body>
            </View>
          ) : walletError && !wallet ? (
            <View style={styles.stateCard} accessibilityLiveRegion="polite">
              <AlertCircle size={20} color="#991B1B" />
              <Heading style={styles.stateHeading}>Unable to load billing wallet</Heading>
              <Body style={styles.stateText}>{walletError}</Body>
              <Pressable
                onPress={handleRefreshAll}
                style={(state) => [
                  styles.retryBtn,
                  state.pressed && styles.pressedFade,
                  Platform.OS === 'web' && (state as { focused?: boolean }).focused
                    ? styles.webFocusRing
                    : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Retry loading wallet">
                <Label style={styles.retryBtnText}>RETRY</Label>
              </Pressable>
            </View>
          ) : (
            <View style={styles.walletHero}>
              <View style={styles.walletHeroTop}>
                <View>
                  <Label style={styles.heroLabel}>AVAILABLE AI BALANCE</Label>
                  <View style={styles.balanceRow}>
                    <Coins size={24} color="#B8F23E" />
                    <Display style={styles.balanceValue}>
                      {availableCredits.toLocaleString()}
                    </Display>
                    <Text style={styles.balanceUnit}>credits</Text>
                  </View>
                </View>

                <View style={styles.planTag}>
                  <ShieldCheck size={13} color="#121212" />
                  <Label style={styles.planTagText}>
                    {(subscription?.planName || 'Free').toUpperCase()} PLAN
                  </Label>
                </View>
              </View>

              <View style={styles.bucketRow}>
                <View style={styles.bucketItem}>
                  <Label style={styles.bucketLabel}>MONTHLY ALLOWANCE</Label>
                  <Text style={styles.bucketValue}>{monthlyCredits.toLocaleString()} cr</Text>
                </View>
                <View style={styles.bucketDivider} />
                <View style={styles.bucketItem}>
                  <Label style={styles.bucketLabel}>TOP-UP BALANCE</Label>
                  <Text style={styles.bucketValue}>{topupCredits.toLocaleString()} cr</Text>
                </View>
                {reservedCredits > 0 ? (
                  <>
                    <View style={styles.bucketDivider} />
                    <View style={styles.bucketItem}>
                      <Label style={styles.bucketLabel}>HELD IN FLIGHT</Label>
                      <Text style={styles.bucketValue}>{reservedCredits.toLocaleString()} cr</Text>
                    </View>
                  </>
                ) : null}
              </View>
            </View>
          )}

          {checkoutError ? (
            <View style={styles.errorBanner} accessibilityLiveRegion="polite">
              <AlertCircle size={16} color="#991B1B" />
              <Body style={styles.errorBannerText}>{checkoutError}</Body>
            </View>
          ) : null}

          {activeOrder ? (
            <View style={styles.checkoutNotice}>
              <View style={styles.checkoutNoticeContent}>
                <Label style={styles.checkoutEyebrow}>
                  CHECKOUT CREATED · {activeOrder.status.toUpperCase()}
                </Label>
                <Heading style={styles.checkoutTitle}>
                  Order {activeOrder.externalOrderId}
                </Heading>
                <Body style={styles.checkoutBody}>
                  Amount {formatUsdFromCents(activeOrder.amountCents, activeOrder.currency)} via{' '}
                  {activeOrder.provider}. Credits post automatically after verified settlement.
                </Body>
              </View>

              {activeOrder.checkoutUrl &&
              !activeOrder.checkoutUrl.startsWith('https://sandbox.jobhub.local') ? (
                <Pressable
                  onPress={() => handleOpenCheckoutUrl(activeOrder.checkoutUrl)}
                  style={(state) => [
                    styles.checkoutLinkBtn,
                    state.pressed && styles.pressedFade,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Complete payment in browser">
                  <Label style={styles.checkoutLinkText}>OPEN INVOICE</Label>
                  <ExternalLink size={13} color="#121212" />
                </Pressable>
              ) : null}
            </View>
          ) : null}

          <View style={styles.section}>
            <Heading style={styles.sectionTitle}>Subscription Plans</Heading>
            {isPlansLoading ? (
              <ActivityIndicator size="small" color="#121212" />
            ) : (
              <View style={[styles.grid, isWide && styles.gridTwoCol]}>
                {plans.map((plan) => {
                  const isCurrent = subscription?.planSlug === plan.slug;
                  const isBusy = isCheckingOut && pendingSlug === plan.slug;
                  return (
                    <View
                      key={plan.id}
                      style={[
                        styles.planCard,
                        isCurrent && styles.planCardActive,
                        isWide && styles.gridItemHalf,
                      ]}>
                      <View style={styles.cardHeaderRow}>
                        <Heading style={styles.cardTitle}>{plan.name}</Heading>
                        <Heading style={styles.cardPrice}>
                          {plan.priceCents === 0
                            ? 'Free'
                            : `${formatUsdFromCents(plan.priceCents, plan.currency)}/mo`}
                        </Heading>
                      </View>
                      {plan.description ? (
                        <Body style={styles.cardDesc}>{plan.description}</Body>
                      ) : null}
                      <View style={styles.featuresList}>
                        {plan.features.map((feat) => (
                          <View key={feat} style={styles.featureRow}>
                            <Check size={13} color="#2F4F00" />
                            <Body style={styles.featureText}>{feat}</Body>
                          </View>
                        ))}
                      </View>

                      {isCurrent ? (
                        <View style={styles.currentPill}>
                          <Label style={styles.currentPillText}>ACTIVE PLAN</Label>
                        </View>
                      ) : plan.priceCents > 0 ? (
                        <Pressable
                          onPress={() => handleStartCheckout('subscription', plan.slug)}
                          disabled={isCheckingOut}
                          style={(state) => [
                            styles.primaryBtn,
                            isCheckingOut && styles.disabledBtn,
                            state.pressed && !isCheckingOut && styles.pressedFade,
                            Platform.OS === 'web' && (state as { focused?: boolean }).focused
                              ? styles.webFocusRing
                              : null,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Upgrade to ${plan.name} plan`}>
                          {isBusy ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <Label style={styles.primaryBtnText}>
                              UPGRADE TO {plan.name.toUpperCase()}
                            </Label>
                          )}
                        </Pressable>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Heading style={styles.sectionTitle}>Credit Top-Up Packs</Heading>
              <Body style={styles.sectionNote}>Non-expiring balance</Body>
            </View>
            {isPackagesLoading ? (
              <ActivityIndicator size="small" color="#121212" />
            ) : (
              <View style={[styles.grid, isWide && styles.gridThreeCol]}>
                {packages.map((pkg) => {
                  const isBusy = isCheckingOut && pendingSlug === pkg.slug;
                  return (
                    <View key={pkg.id} style={[styles.pkgCard, isWide && styles.gridItemThird]}>
                      <View style={styles.pkgBadge}>
                        <Coins size={12} color="#2F4F00" />
                        <Label style={styles.pkgBadgeText}>
                          {pkg.credits.toLocaleString()} CREDITS
                        </Label>
                      </View>
                      <Heading style={styles.cardTitle}>{pkg.name}</Heading>
                      {pkg.description ? (
                        <Body style={styles.cardDesc}>{pkg.description}</Body>
                      ) : null}
                      <Pressable
                        onPress={() => handleStartCheckout('topup', pkg.slug)}
                        disabled={isCheckingOut}
                        style={(state) => [
                          styles.secondaryBtn,
                          isCheckingOut && styles.disabledBtn,
                          state.pressed && !isCheckingOut && styles.pressedFade,
                          Platform.OS === 'web' && (state as { focused?: boolean }).focused
                            ? styles.webFocusRing
                            : null,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Purchase ${pkg.name} for ${formatUsdFromCents(pkg.priceCents, pkg.currency)}`}>
                        {isBusy ? (
                          <ActivityIndicator size="small" color="#121212" />
                        ) : (
                          <Label style={styles.secondaryBtnText}>
                            BUY · {formatUsdFromCents(pkg.priceCents, pkg.currency)}
                          </Label>
                        )}
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          <View style={styles.section}>
            <Heading style={styles.sectionTitle}>Ledger History</Heading>
            {isLedgerLoading ? (
              <ActivityIndicator size="small" color="#121212" />
            ) : ledgerError ? (
              <View style={styles.stateCard}>
                <Body style={styles.stateText}>{ledgerError}</Body>
              </View>
            ) : entries.length === 0 ? (
              <View style={styles.stateCard}>
                <Body style={styles.stateText}>
                  No credit transactions recorded yet. Top-ups and AI audits appear here.
                </Body>
              </View>
            ) : (
              <View style={styles.ledgerCard}>
                {entries.map((entry, idx) => {
                  const isCredit = entry.deltaMicroUsd >= 0;
                  return (
                    <View
                      key={entry.id}
                      style={[
                        styles.ledgerRow,
                        idx === entries.length - 1 && styles.ledgerRowLast,
                      ]}>
                      <View style={styles.ledgerLeft}>
                        <View style={[styles.ledgerIcon, isCredit ? styles.ledgerCreditBg : styles.ledgerSpendBg]}>
                          {isCredit ? (
                            <ArrowDownLeft size={14} color="#2F4F00" />
                          ) : (
                            <ArrowUpRight size={14} color="#121212" />
                          )}
                        </View>
                        <View>
                          <Text style={styles.ledgerType}>
                            {entry.entryType.replace(/_/g, ' ').toUpperCase()}
                          </Text>
                          <Body style={styles.ledgerMeta}>
                            {entry.bucket === 'monthly_allowance' ? 'Monthly Allowance' : 'Top-Up Bucket'}
                          </Body>
                        </View>
                      </View>
                      <Text style={[styles.ledgerAmount, isCredit && styles.ledgerAmountCredit]}>
                        {isCredit ? '+' : ''}
                        {entry.deltaCredits.toLocaleString()} cr
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  scrollContent: {
    paddingHorizontal: Layout.gutterMobile,
    paddingBottom: 40,
  },
  container: {
    width: '100%',
    alignSelf: 'center',
    gap: 20,
  },
  containerWide: {
    maxWidth: Layout.maxWidthWide,
    paddingHorizontal: 12,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
  },
  backBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: Radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    ...SurfacePresets.cardStatic,
  },
  backText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.light.text,
  },
  refreshBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    ...SurfacePresets.cardStatic,
  },
  refreshLabel: {
    fontSize: 11,
    color: Colors.light.text,
  },
  header: {
    gap: 4,
  },
  eyebrow: {
    fontSize: 11,
    color: Colors.light.textSecondary,
  },
  title: {
    fontSize: 28,
    color: Colors.light.text,
  },
  walletHero: {
    ...SurfacePresets.heroDark,
    borderRadius: Radius.lg,
    padding: 20,
    gap: 18,
  },
  walletHeroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    flexWrap: 'wrap',
  },
  heroLabel: {
    color: '#D1D5DB',
    fontSize: 11,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 6,
  },
  balanceValue: {
    fontSize: 34,
    color: '#FFFFFF',
  },
  balanceUnit: {
    fontSize: 14,
    fontWeight: '600',
    color: '#D1D5DB',
  },
  planTag: {
    backgroundColor: Colors.light.primary,
    borderRadius: Radius.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  planTagText: {
    fontSize: 11,
    color: Colors.light.primaryForeground,
  },
  bucketRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#2A2D26',
  },
  bucketItem: {
    gap: 2,
  },
  bucketLabel: {
    fontSize: 10,
    color: '#A0A49B',
  },
  bucketValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  bucketDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#2A2D26',
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FCA5A5',
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorBannerText: {
    flex: 1,
    color: '#991B1B',
    fontSize: 13,
  },
  checkoutNotice: {
    backgroundColor: '#ECFCCB',
    borderColor: '#A3E635',
    borderWidth: 1,
    borderRadius: Radius.md,
    padding: 16,
    gap: 10,
  },
  checkoutNoticeContent: {
    gap: 4,
  },
  checkoutEyebrow: {
    fontSize: 10,
    color: '#2F4F00',
  },
  checkoutTitle: {
    fontSize: 15,
    color: '#121212',
  },
  checkoutBody: {
    fontSize: 13,
    color: '#365314',
  },
  checkoutLinkBtn: {
    ...ControlPresets.primaryLime,
    minHeight: 44,
    borderRadius: Radius.full,
    paddingHorizontal: 16,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  checkoutLinkText: {
    fontSize: 12,
    color: '#121212',
  },
  section: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  sectionTitle: {
    fontSize: 18,
    color: Colors.light.text,
  },
  sectionNote: {
    fontSize: 12,
    color: Colors.light.textSecondary,
  },
  grid: {
    gap: 12,
  },
  gridTwoCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridThreeCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridItemHalf: {
    flex: 1,
    minWidth: 280,
  },
  gridItemThird: {
    flex: 1,
    minWidth: 220,
  },
  planCard: {
    ...SurfacePresets.cardInteractive,
    borderRadius: Radius.md,
    padding: 18,
    gap: 12,
  },
  planCardActive: {
    borderColor: '#121212',
    borderWidth: 1.5,
  },
  pkgCard: {
    ...SurfacePresets.cardInteractive,
    borderRadius: Radius.md,
    padding: 18,
    gap: 10,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  cardTitle: {
    fontSize: 17,
    color: Colors.light.text,
  },
  cardPrice: {
    fontSize: 16,
    color: Colors.light.text,
  },
  cardDesc: {
    fontSize: 13,
    color: Colors.light.textSecondary,
    lineHeight: 19,
  },
  featuresList: {
    gap: 6,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  featureText: {
    fontSize: 13,
    color: Colors.light.text,
    flex: 1,
  },
  currentPill: {
    ...ControlPresets.primaryLime,
    minHeight: 40,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentPillText: {
    fontSize: 11,
    color: '#121212',
  },
  primaryBtn: {
    ...ControlPresets.primaryObsidian,
    minHeight: 44,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryBtnText: {
    fontSize: 12,
    color: '#FFFFFF',
  },
  secondaryBtn: {
    ...ControlPresets.primaryLime,
    minHeight: 44,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginTop: 'auto',
  },
  secondaryBtnText: {
    fontSize: 12,
    color: '#121212',
  },
  pkgBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.light.tagBackground,
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pkgBadgeText: {
    fontSize: 10,
    color: '#2F4F00',
  },
  ledgerCard: {
    ...SurfacePresets.cardStatic,
    borderRadius: Radius.md,
    paddingHorizontal: 16,
  },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.border,
  },
  ledgerRowLast: {
    borderBottomWidth: 0,
  },
  ledgerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ledgerIcon: {
    width: 30,
    height: 30,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ledgerCreditBg: {
    backgroundColor: '#ECFCCB',
  },
  ledgerSpendBg: {
    backgroundColor: Colors.light.cardMuted,
  },
  ledgerType: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.light.text,
  },
  ledgerMeta: {
    fontSize: 12,
    color: Colors.light.textSecondary,
  },
  ledgerAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.light.text,
  },
  ledgerAmountCredit: {
    color: '#2F4F00',
  },
  stateCard: {
    ...SurfacePresets.cardStatic,
    borderRadius: Radius.md,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  stateHeading: {
    fontSize: 16,
    color: Colors.light.text,
  },
  stateText: {
    fontSize: 13,
    color: Colors.light.textSecondary,
    textAlign: 'center',
  },
  retryBtn: {
    ...ControlPresets.primaryObsidian,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: Radius.full,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  retryBtnText: {
    fontSize: 12,
    color: '#FFFFFF',
  },
  disabledBtn: {
    opacity: 0.6,
  },
  pressedFade: {
    opacity: 0.84,
  },
  webFocusRing: {
    outlineStyle: 'solid',
    outlineWidth: 2,
    outlineColor: Colors.light.darkAnchor,
  },
});
