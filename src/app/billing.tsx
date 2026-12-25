import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/services/api/query-client';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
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
import { useDockClearance } from '@/components/organisms/floating-dock';
import { WorkspaceHeader } from '@/components/organisms/workspace-header';
import { Colors, ControlPresets, Layout, Radius, SurfacePresets } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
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
  const queryClient = useQueryClient();
  const { isDesktop, isTablet, isTabletUp, showSidebar, gutter } = useResponsive();
  const isWide = isDesktop || isTablet;
  const dockClearance = useDockClearance(undefined, 32);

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
    Promise.all([
      refreshWallet(),
      refreshLedger(),
      queryClient.invalidateQueries({ queryKey: queryKeys.cv.documents() }),
      queryClient.invalidateQueries({ queryKey: queryKeys.cv.audits() }),
      queryClient.invalidateQueries({ queryKey: queryKeys.vacancies.all }),
    ]).catch(() => {});
  };

  const monthlyCredits = Math.floor((wallet?.monthlyAllowanceMicroUsd ?? 0) / 1000);
  const topupCredits = Math.floor((wallet?.topupBalanceMicroUsd ?? 0) / 1000);
  const reservedCredits = Math.floor((wallet?.reservedMicroUsd ?? 0) / 1000);
  const availableCredits = wallet?.availableCredits ?? 0;

  const backButton = !showSidebar ? (
    <Pressable
      onPress={() => router.back()}
      style={state => [
        styles.backBtn,
        isTablet && styles.backBtnTablet,
        process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
          ? styles.webSurfaceHover
          : null,
        state.pressed && styles.pressedFade,
        Platform.OS === 'web' && (state as { focused?: boolean }).focused
          ? styles.webFocusRing
          : null,
      ]}
      accessibilityRole="button"
      accessibilityLabel="Go back">
      <ChevronLeft size={18} color="#121212" />
      {isTablet ? <Text style={styles.backText}>Back</Text> : null}
    </Pressable>
  ) : undefined;

  const syncButton = (
    <Pressable
      onPress={handleRefreshAll}
      disabled={isRefetching}
      style={state => [
        styles.refreshBtn,
        isTabletUp && styles.refreshBtnWide,
        process.env.EXPO_OS === 'web' && !isRefetching && (state as { hovered?: boolean }).hovered
          ? styles.webSurfaceHover
          : null,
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
        <RefreshCw size={14} color="#121212" />
      )}
      <Label style={styles.refreshLabel}>SYNC</Label>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: gutter, paddingBottom: dockClearance },
        ]}>
        <View
          style={[
            styles.container,
            isTablet && styles.containerTablet,
            isDesktop && styles.containerDesktop,
          ]}>
          <WorkspaceHeader
            eyebrow="WALLET & SUBSCRIPTION"
            title="Credits & Billing"
            leftAccessory={backButton}
            rightAccessory={syncButton}
          />

          {isWalletLoading && !wallet ? (
            <View style={[styles.stateCard, isTabletUp && styles.cardFlatWide]} accessibilityLiveRegion="polite">
              <ActivityIndicator size="small" color="#121212" />
              <Body style={styles.stateText}>Loading credit wallet...</Body>
            </View>
          ) : walletError && !wallet ? (
            <View style={[styles.stateCard, isTabletUp && styles.cardFlatWide]} accessibilityLiveRegion="polite">
              <AlertCircle size={20} color="#991B1B" />
              <Heading style={styles.stateHeading}>Unable to load billing wallet</Heading>
              <Body style={styles.stateText}>{walletError}</Body>
              <Pressable
                onPress={handleRefreshAll}
                style={state => [
                  styles.retryBtn,
                  isTabletUp && styles.btnWide,
                  process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                    ? styles.webDarkHover
                    : null,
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
            <View style={[styles.walletHero, isTabletUp && styles.walletHeroWide]}>
              <View style={styles.walletHeroTop}>
                <View>
                  <Label style={styles.heroLabel}>AVAILABLE AI BALANCE</Label>
                  <View style={styles.balanceRow}>
                    <Coins size={22} color="#B8F23E" />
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
            <View style={[styles.checkoutNotice, isTabletUp && styles.cardFlatWide]}>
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
                  style={state => [
                    styles.checkoutLinkBtn,
                    isTabletUp && styles.btnWide,
                    process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                      ? styles.webLimeHover
                      : null,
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
              <View
                style={[
                  styles.grid,
                  isWide &&
                    (isDesktop && plans.length >= 3 ? styles.gridThreeCol : styles.gridTwoCol),
                ]}>
                {plans.map(plan => {
                  const isCurrent = subscription?.planSlug === plan.slug;
                  const isBusy = isCheckingOut && pendingSlug === plan.slug;
                  return (
                    <View
                      key={plan.id}
                      style={[
                        styles.planCard,
                        isTabletUp && styles.cardFlatWide,
                        isCurrent && styles.planCardActive,
                        isWide &&
                          process.env.EXPO_OS !== 'web' &&
                          (isDesktop && plans.length >= 3
                            ? styles.gridItemThird
                            : styles.gridItemHalf),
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
                        {plan.features.map(feat => (
                          <View key={feat} style={styles.featureRow}>
                            <Check size={13} color="#2F4F00" />
                            <Body style={styles.featureText}>{feat}</Body>
                          </View>
                        ))}
                      </View>

                      {isCurrent ? (
                        <View style={[styles.currentPill, isTabletUp && styles.currentBadgeWide]}>
                          <Check size={13} color="#2F4F00" strokeWidth={2.5} />
                          <Label style={styles.currentPillText}>ACTIVE PLAN</Label>
                        </View>
                      ) : plan.priceCents > 0 ? (
                        <Pressable
                          onPress={() => handleStartCheckout('subscription', plan.slug)}
                          disabled={isCheckingOut}
                          style={state => [
                            styles.primaryBtn,
                            isTabletUp && styles.ctaCompactWide,
                            isCheckingOut && styles.disabledBtn,
                            process.env.EXPO_OS === 'web' &&
                            !isCheckingOut &&
                            (state as { hovered?: boolean }).hovered
                              ? styles.webDarkHover
                              : null,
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
              <View
                style={[
                  styles.grid,
                  isWide && (isDesktop ? styles.gridThreeCol : styles.gridTwoCol),
                ]}>
                {packages.map(pkg => {
                  const isBusy = isCheckingOut && pendingSlug === pkg.slug;
                  return (
                    <View
                      key={pkg.id}
                      style={[
                        styles.pkgCard,
                        isTabletUp && styles.cardFlatWide,
                        isWide &&
                          process.env.EXPO_OS !== 'web' &&
                          (isDesktop ? styles.gridItemThird : styles.gridItemHalf),
                      ]}>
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
                        style={state => [
                          styles.secondaryBtn,
                          isTabletUp && styles.ctaCompactWide,
                          isCheckingOut && styles.disabledBtn,
                          process.env.EXPO_OS === 'web' &&
                          !isCheckingOut &&
                          (state as { hovered?: boolean }).hovered
                            ? styles.webLimeHover
                            : null,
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
              <View style={[styles.stateCard, isTabletUp && styles.cardFlatWide]}>
                <Body style={styles.stateText}>{ledgerError}</Body>
              </View>
            ) : entries.length === 0 ? (
              <View style={[styles.stateCard, isTabletUp && styles.cardFlatWide]}>
                <Body style={styles.stateText}>
                  No credit transactions recorded yet. Top-ups and AI audits appear here.
                </Body>
              </View>
            ) : (
              <View style={[styles.ledgerCard, isTabletUp && styles.cardFlatWide]}>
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
                        <View
                          style={[
                            styles.ledgerIcon,
                            isCredit ? styles.ledgerCreditBg : styles.ledgerSpendBg,
                          ]}>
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
                            {entry.bucket === 'monthly_allowance'
                              ? 'Monthly Allowance'
                              : 'Top-Up Bucket'}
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
    paddingBottom: 40,
  },
  container: {
    width: '100%',
    maxWidth: Layout.maxWidthContent,
    alignSelf: 'center',
    gap: 18,
  },
  containerTablet: {
    maxWidth: Layout.maxWidthWide,
  },
  containerDesktop: {
    maxWidth: Layout.maxWidthWorkspace,
  },
  cardFlatWide: {
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    boxShadow: 'none',
  },
  backBtn: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: Radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    ...SurfacePresets.cardStatic,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  backBtnTablet: {
    paddingHorizontal: 12,
    borderRadius: Radius.full,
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
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  refreshBtnWide: {
    minHeight: 40,
    borderRadius: Radius.full,
    borderCurve: 'continuous',
    boxShadow: 'none',
  },
  refreshLabel: {
    fontSize: 11,
    color: Colors.light.text,
  },
  walletHero: {
    ...SurfacePresets.heroDark,
    borderRadius: Radius.lg,
    padding: 20,
    gap: 18,
  },
  walletHeroWide: {
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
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
    borderRadius: 12,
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
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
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
    fontSize: 16,
    fontWeight: '800',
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
    ...(process.env.EXPO_OS === 'web'
      ? ({
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 14,
        } as any)
      : {
          flexDirection: 'row',
          flexWrap: 'wrap',
        }),
  },
  gridThreeCol: {
    ...(process.env.EXPO_OS === 'web'
      ? ({
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 14,
        } as any)
      : {
          flexDirection: 'row',
          flexWrap: 'wrap',
        }),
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
    flex: 1,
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 'auto',
  },
  currentBadgeWide: {
    alignSelf: 'flex-start',
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    backgroundColor: '#EFFCD3',
    borderWidth: 1,
    borderColor: '#B8F23E',
  },
  currentPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#2F4F00',
    letterSpacing: 0.4,
  },
  primaryBtn: {
    ...ControlPresets.primaryObsidian,
    minHeight: 44,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginTop: 'auto',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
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
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  ctaCompactWide: {
    alignSelf: 'flex-start',
    minHeight: 42,
    paddingHorizontal: 18,
    borderRadius: Radius.full,
    borderCurve: 'continuous',
  },
  btnWide: {
    minHeight: 40,
    borderRadius: Radius.full,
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
    fontVariant: ['tabular-nums'],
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
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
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
  webSurfaceHover: {
    backgroundColor: '#F4F6F0',
  },
  webLimeHover: {
    backgroundColor: '#C5F65D',
  },
  webDarkHover: {
    backgroundColor: '#252622',
  },
  webFocusRing: {
    outlineStyle: 'solid',
    outlineWidth: 2,
    outlineColor: Colors.light.darkAnchor,
  } as any,
});
