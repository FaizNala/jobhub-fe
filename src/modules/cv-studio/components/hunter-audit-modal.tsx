import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  PressableStateCallbackType,
  ScrollView,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { router } from 'expo-router';
import {
  AlertCircle,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Coins,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import { Colors, Radius, SurfacePresets } from '@/constants/theme';
import { AdaptiveModal } from '@/components/organisms/adaptive-modal';
import { useResponsive } from '@/hooks/use-responsive';
import { DisplayText, Heading, Body, Label, Text } from '@/components/atoms/typography';
import { useAuthStore } from '@/modules/auth/auth.store';
import { useHunterLaunchStore } from '@/modules/hunter/hunter-launch.store';
import { useJobs } from '@/modules/vacancies';
import { useCvAudits, useRunCvAudit } from '../cv.hooks';
import type { CvAudit, CvHealthMetrics } from '../cv.types';

export interface HunterAuditModalProps {
  visible: boolean;
  metrics: CvHealthMetrics | null;
  cvDocumentId?: string;
  cvLabel?: string;
  onClose: () => void;
}

function pressableStyle(base: StyleProp<ViewStyle>, disabled = false) {
  return (state: PressableStateCallbackType): StyleProp<ViewStyle> => [
    base,
    state.pressed && !disabled ? styles.pressedFade : null,
    Platform.OS === 'web' && (state as { focused?: boolean }).focused
      ? styles.webFocusRing
      : null,
    Platform.OS === 'web' && !disabled ? ({ cursor: 'pointer' } as any) : null,
  ];
}

function AuditSkeletonCards({ reducedMotion }: { reducedMotion: boolean }) {
  const pulse = useSharedValue(reducedMotion ? 0.72 : 0.92);

  useEffect(() => {
    if (reducedMotion) {
      pulse.value = 0.72;
      return;
    }
    pulse.value = withRepeat(
      withSequence(
        withTiming(0.42, { duration: 850, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.95, { duration: 850, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, [pulse, reducedMotion]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  return (
    <View style={styles.findingsList} accessibilityLiveRegion="polite">
      {[0, 1, 2].map((idx) => (
        <Animated.View key={idx} style={[styles.findingCard, animatedStyle]}>
          <View style={styles.skeletonIcon} />
          <View style={styles.findingContent}>
            <View style={styles.findingTitleRow}>
              <View style={[styles.skeletonLine, { width: idx === 1 ? '42%' : '34%', height: 13 }]} />
              <View style={styles.skeletonBadge} />
            </View>
            <View style={[styles.skeletonLine, { width: '92%', marginTop: 4 }]} />
            <View style={[styles.skeletonLine, { width: idx === 2 ? '78%' : '66%' }]} />
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

function formatShortDate(timestampMs: number): string {
  if (!timestampMs) return 'Recent';
  try {
    return new Date(timestampMs).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'Recent';
  }
}

export const HunterAuditModal: React.FC<HunterAuditModalProps> = ({
  visible,
  metrics,
  cvDocumentId,
  cvLabel,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const reducedMotion = useReducedMotion();
  const walletCredits = useAuthStore((s) => s.wallet?.availableCredits ?? 0);

  const [selectedVacancyId, setSelectedVacancyId] = useState<string | undefined>(undefined);
  const [selectedAuditId, setSelectedAuditId] = useState<string | null>(null);

  const { jobs } = useJobs('all', { ignoreFilters: true, enabled: visible });
  const { audits, meta } = useCvAudits(visible);

  const {
    latestOutcome,
    isRunning,
    isInsufficientCredits,
    requiredCredits,
    error: runError,
    runAudit,
    clearAuditRun,
  } = useRunCvAudit();

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose, visible]);

  const activeAudit: CvAudit | null = useMemo(() => {
    if (selectedAuditId) {
      const match = audits.find((item) => item.id === selectedAuditId);
      if (match) return match;
    }
    return latestOutcome?.audit ?? audits[0] ?? null;
  }, [audits, latestOutcome, selectedAuditId]);

  const selectableJobs = useMemo(() => jobs.slice(0, 8), [jobs]);
  const recentAudits = useMemo(() => audits.slice(0, 5), [audits]);

  const availableCredits = meta?.availableCredits ?? walletCredits;
  const estimatedCredits = meta?.estimatedCredits ?? 5;
  const isAiConfigured = meta?.aiConfigured ?? true;

  if (!metrics) return null;

  const findJobLabel = (vacancyId: string | null) => {
    if (!vacancyId) return 'General CV Profile';
    const job = jobs.find((j) => j.id === vacancyId);
    return job ? `${job.title} @ ${job.company}` : `Vacancy #${vacancyId}`;
  };

  const handlePrimaryAction = async () => {
    if (isInsufficientCredits) {
      Haptics.selectionAsync().catch(() => {});
      onClose();
      router.push('/billing' as any);
      return;
    }

    if (isRunning || !isAiConfigured) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    try {
      const outcome = await runAudit({
        vacancyId: selectedVacancyId,
        cvDocumentId,
      });
      setSelectedAuditId(outcome.audit.id);
    } catch {
      // Handled via runError / isInsufficientCredits banner above footer
    }
  };

  const handleLaunchHunterChat = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const targetVacancyId = activeAudit?.vacancyId ?? selectedVacancyId;
    const roleLabel = targetVacancyId ? findJobLabel(targetVacancyId) : undefined;
    const resolvedCvLabel = cvLabel?.trim() || 'CV Studio Profile';
    const contextLabel =
      roleLabel && cvDocumentId
        ? `${resolvedCvLabel} · ${roleLabel}`
        : roleLabel
          ? `CV Audit: ${roleLabel}`
          : resolvedCvLabel;
    useHunterLaunchStore.getState().queueLaunch({
      title: contextLabel,
      focus: {
        kind: roleLabel && cvDocumentId ? 'dual' : 'cv',
        ...(cvDocumentId ? { cvDocumentId, cvLabel: resolvedCvLabel } : {}),
        ...(targetVacancyId ? { vacancyId: targetVacancyId } : {}),
        label: contextLabel,
      },
    });
    onClose();
    router.push('/agent' as any);
  };

  const displayScore = isRunning
    ? '--'
    : activeAudit
      ? activeAudit.result.overallScore
      : metrics.score;
  const displayHeadline = isRunning
    ? selectedVacancyId
      ? findJobLabel(selectedVacancyId)
      : 'Analyzing Profile & Impact'
    : activeAudit
      ? findJobLabel(activeAudit.vacancyId)
      : metrics.level;
  const displaySubline = isRunning
    ? 'REVIEWING YOUR CV'
    : activeAudit
      ? `AI DEEP AUDIT (${activeAudit.costCredits} CREDITS)`
      : 'OVERALL ATS READINESS';
  const displaySummary = isRunning
    ? 'Scanning role alignment, keywords, and measurable impact across your experience.'
    : activeAudit
      ? activeAudit.result.summary
      : 'Review of your core CV sections against hiring screening structure and applicant tracking readability.';

  return (
    <AdaptiveModal
      visible={visible}
      onClose={onClose}
      desktopMode="drawer"
      maxWidth={560}
      accessibilityLabel="Close audit modal"
      contentStyle={isDesktop ? styles.drawerSurfaceDesktop : styles.sheetSurfaceMobile}
    >
      <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.sheetHeader}>
            <View style={styles.headerLeft}>
              <View style={styles.hunterBadge}>
                <Bot size={14} color="#2F4F00" />
                <Label style={styles.hunterBadgeText}>HUNTER AI AUDIT</Label>
              </View>
              <Heading style={styles.sheetTitle}>Dossier Strength Review</Heading>
            </View>
            <Pressable
              onPress={onClose}
              style={pressableStyle(styles.closeButton)}
              accessibilityRole="button"
              accessibilityLabel="Close modal"
            >
              <X size={18} color="#121212" />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={true}
            style={styles.scrollView}
            contentContainerStyle={styles.scrollBody}
          >
            {/* Score Summary Box (exact original inset style) */}
            <View style={styles.summaryBox}>
              <View style={styles.summaryTop}>
                <View style={styles.flexOne}>
                  <Label style={styles.summarySub}>{displaySubline}</Label>
                  <Heading style={styles.summaryLevel}>{displayHeadline}</Heading>
                </View>
                <View style={styles.scoreBadge}>
                  <DisplayText style={styles.scoreBadgeNumber}>{displayScore}</DisplayText>
                  <Text style={styles.scoreBadgeMax}>/100</Text>
                </View>
              </View>
              <Body style={styles.summaryDesc}>{displaySummary}</Body>
            </View>

            {/* Quiet Optional Target Role Filter */}
            {selectableJobs.length > 0 ? (
              <View style={styles.compactRowSection}>
                <Label style={styles.findingsHeader}>TARGET ROLE FOR AI AUDIT</Label>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.pillRow}
                >
                  <Pressable
                    disabled={isRunning}
                    onPress={() => {
                      clearAuditRun();
                      setSelectedVacancyId(undefined);
                    }}
                    style={pressableStyle(
                      [styles.filterPill, !selectedVacancyId && styles.filterPillActive],
                      isRunning
                    )}
                    accessibilityRole="button"
                    accessibilityState={{ selected: !selectedVacancyId, disabled: isRunning }}
                  >
                    <Label
                      style={[
                        styles.filterPillText,
                        !selectedVacancyId && styles.filterPillTextActive,
                      ]}
                    >
                      General CV
                    </Label>
                  </Pressable>

                  {selectableJobs.map((job) => {
                    const selected = selectedVacancyId === job.id;
                    return (
                      <Pressable
                        key={job.id}
                        disabled={isRunning}
                        onPress={() => {
                          clearAuditRun();
                          setSelectedVacancyId(job.id);
                        }}
                        style={pressableStyle(
                          [styles.filterPill, selected && styles.filterPillActive],
                          isRunning
                        )}
                        accessibilityRole="button"
                        accessibilityState={{ selected, disabled: isRunning }}
                      >
                        <Label
                          numberOfLines={1}
                          style={[
                            styles.filterPillText,
                            selected && styles.filterPillTextActive,
                          ]}
                        >
                          {job.title} @ {job.company}
                        </Label>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}

            {/* Saved History Switcher (quiet horizontal pills when > 1) */}
            {recentAudits.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.pillRow}
              >
                {recentAudits.map((item) => {
                  const selected = activeAudit?.id === item.id;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => setSelectedAuditId(item.id)}
                      style={pressableStyle([
                        styles.filterPill,
                        selected && styles.filterPillActive,
                      ])}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                    >
                      <Label
                        numberOfLines={1}
                        style={[styles.filterPillText, selected && styles.filterPillTextActive]}
                      >
                        {formatShortDate(item.createdAt)} · {item.result.overallScore}/100
                      </Label>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            {/* Findings List (unified findingCard design) */}
            <View style={styles.findingsSection}>
              <Label style={styles.findingsHeader}>
                {isRunning
                  ? 'ANALYZING SECTIONS'
                  : activeAudit
                    ? 'AI AUDIT FINDINGS'
                    : 'BASELINE AUDIT FINDINGS'}
              </Label>

              {isRunning ? (
                <AuditSkeletonCards reducedMotion={Boolean(reducedMotion)} />
              ) : (
                <View style={styles.findingsList}>
                {activeAudit ? (
                  <>
                    {activeAudit.result.strengths.map((str, idx) => (
                      <View key={`str-${idx}`} style={styles.findingCard}>
                        <View style={styles.findingIconBlock}>
                          <CheckCircle2 size={16} color="#2F4F00" />
                        </View>
                        <View style={styles.findingContent}>
                          <View style={styles.findingTitleRow}>
                            <Heading style={styles.findingSectionName}>Strength</Heading>
                            <Label style={[styles.findingTypeBadge, styles.findingTypeStrength]}>
                              STRENGTH
                            </Label>
                          </View>
                          <Body style={styles.findingMessage}>{str}</Body>
                        </View>
                      </View>
                    ))}

                    {activeAudit.result.gaps.map((gap, idx) => (
                      <View key={`gap-${idx}`} style={styles.findingCard}>
                        <View style={styles.findingIconBlock}>
                          <AlertCircle size={16} color="#8A6508" />
                        </View>
                        <View style={styles.findingContent}>
                          <View style={styles.findingTitleRow}>
                            <Heading style={styles.findingSectionName}>Gap Detected</Heading>
                            <Label style={[styles.findingTypeBadge, styles.findingTypeTip]}>
                              GAP
                            </Label>
                          </View>
                          <Body style={styles.findingMessage}>{gap}</Body>
                        </View>
                      </View>
                    ))}

                    {activeAudit.result.missingKeywords.length > 0 ? (
                      <View style={styles.findingCard}>
                        <View style={styles.findingIconBlock}>
                          <AlertCircle size={16} color="#8A6508" />
                        </View>
                        <View style={styles.findingContent}>
                          <View style={styles.findingTitleRow}>
                            <Heading style={styles.findingSectionName}>Missing Keywords</Heading>
                            <Label style={[styles.findingTypeBadge, styles.findingTypeTip]}>
                              KEYWORDS
                            </Label>
                          </View>
                          <Body style={styles.findingMessage}>
                            {activeAudit.result.missingKeywords.join(', ')}
                          </Body>
                        </View>
                      </View>
                    ) : null}

                    {activeAudit.result.bulletRewrites.map((rw, idx) => (
                      <View key={`rw-${idx}`} style={styles.findingCard}>
                        <View style={styles.findingIconBlock}>
                          <ArrowUpRight size={16} color="#2F4F00" />
                        </View>
                        <View style={styles.findingContent}>
                          <View style={styles.findingTitleRow}>
                            <Heading style={styles.findingSectionName}>{rw.section}</Heading>
                            <Label style={[styles.findingTypeBadge, styles.findingTypeStrength]}>
                              REWRITE
                            </Label>
                          </View>
                          <Body style={styles.findingMessage}>{rw.original}</Body>
                          <View style={styles.suggestionBox}>
                            <ArrowUpRight size={13} color="#2F4F00" />
                            <Body style={styles.suggestionText}>{rw.suggested}</Body>
                          </View>
                          {rw.reason ? (
                            <Body style={styles.summaryDesc}>{rw.reason}</Body>
                          ) : null}
                        </View>
                      </View>
                    ))}
                  </>
                ) : (
                  metrics.auditItems.map((item, idx) => (
                    <View key={idx} style={styles.findingCard}>
                      <View style={styles.findingIconBlock}>
                        {item.type === 'strength' ? (
                          <CheckCircle2 size={16} color="#2F4F00" />
                        ) : (
                          <AlertCircle size={16} color="#8A6508" />
                        )}
                      </View>
                      <View style={styles.findingContent}>
                        <View style={styles.findingTitleRow}>
                          <Heading style={styles.findingSectionName}>{item.section}</Heading>
                          <Label
                            style={[
                              styles.findingTypeBadge,
                              item.type === 'strength'
                                ? styles.findingTypeStrength
                                : styles.findingTypeTip,
                            ]}
                          >
                            {item.type.toUpperCase()}
                          </Label>
                        </View>
                        <Body style={styles.findingMessage}>{item.message}</Body>
                        {item.suggestion ? (
                          <View style={styles.suggestionBox}>
                            <ArrowUpRight size={13} color="#2F4F00" />
                            <Body style={styles.suggestionText}>{item.suggestion}</Body>
                          </View>
                        ) : null}
                      </View>
                    </View>
                  ))
                )}
              </View>
              )}
            </View>
          </ScrollView>

          {/* Clean Single-Primary Footer */}
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom + 14, 18) }]}>
            {!isAiConfigured ? (
              <View style={styles.inlineNoticeWarn} accessibilityLiveRegion="polite">
                <AlertCircle size={14} color="#8A6508" />
                <Body style={styles.inlineNoticeWarnText}>
                  AI review isn&apos;t active yet. Credits remain untouched.
                </Body>
              </View>
            ) : isInsufficientCredits ? (
              <View style={styles.inlineNoticeWarn} accessibilityLiveRegion="polite">
                <AlertCircle size={14} color="#8A6508" />
                <Body style={styles.inlineNoticeWarnText}>
                  {requiredCredits
                    ? `Needs ~${requiredCredits} credits (balance: ${availableCredits}).`
                    : `Insufficient credits (balance: ${availableCredits}).`}
                </Body>
              </View>
            ) : runError ? (
              <View style={styles.inlineNoticeWarn} accessibilityLiveRegion="polite">
                <AlertCircle size={14} color="#8A6508" />
                <Body style={styles.inlineNoticeWarnText}>{runError}</Body>
              </View>
            ) : null}

            <Pressable
              disabled={(!isInsufficientCredits && (isRunning || !isAiConfigured))}
              onPress={handlePrimaryAction}
              style={pressableStyle(
                [
                  styles.chatButton,
                  !isInsufficientCredits && (isRunning || !isAiConfigured) && styles.disabledBtn,
                ],
                !isInsufficientCredits && (isRunning || !isAiConfigured)
              )}
              accessibilityRole="button"
              accessibilityLabel={
                isInsufficientCredits ? 'Top up credits in Billing' : 'Run AI Deep Audit'
              }
              accessibilityState={{
                busy: isRunning,
                disabled: !isInsufficientCredits && (isRunning || !isAiConfigured),
              }}
            >
              {isRunning ? (
                <>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Label style={styles.chatButtonText}>ANALYZING CV (~10S)...</Label>
                </>
              ) : isInsufficientCredits ? (
                <>
                  <Coins size={16} color="#FFFFFF" />
                  <Label style={styles.chatButtonText}>TOP UP CREDITS IN BILLING</Label>
                </>
              ) : (
                <>
                  <ShieldCheck size={16} color="#FFFFFF" />
                  <Label style={styles.chatButtonText}>
                    RUN AI DEEP AUDIT · ~{estimatedCredits} CREDITS
                  </Label>
                </>
              )}
            </Pressable>

            <Pressable
              onPress={handleLaunchHunterChat}
              style={pressableStyle(styles.secondaryLinkBtn)}
              accessibilityRole="button"
              accessibilityLabel="Consult Hunter in chat"
            >
              <Bot size={14} color="#5A5D54" />
              <Label style={styles.secondaryLinkText}>Consult Hunter in chat</Label>
            </Pressable>
          </View>
      </View>
    </AdaptiveModal>
  );
};

const styles = StyleSheet.create({
  sheetSurfaceMobile: {
    height: '84%',
    maxHeight: '88%',
  },
  drawerSurfaceDesktop: {
    height: '100%',
  },
  sheetContainer: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    backgroundColor: '#FFFFFF',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F4F6F0',
  },
  headerLeft: {
    gap: 2,
  },
  hunterBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  hunterBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#2F4F00',
    letterSpacing: 0.5,
  },
  sheetTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#121212',
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollBody: {
    paddingHorizontal: 20,
    paddingVertical: 18,
    gap: 16,
  },
  summaryBox: {
    ...SurfacePresets.inset,
    borderRadius: Radius.md,
    padding: 16,
    gap: 8,
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  flexOne: {
    flex: 1,
    paddingRight: 10,
  },
  summarySub: {
    fontSize: 10,
    fontWeight: '700',
    color: '#5A5D54',
    letterSpacing: 0.5,
  },
  summaryLevel: {
    fontSize: 18,
    fontWeight: '800',
    color: '#121212',
  },
  scoreBadge: {
    flexDirection: 'row',
    alignItems: 'baseline',
    backgroundColor: '#EFFCD3',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: '#B8F23E',
  },
  scoreBadgeNumber: {
    fontSize: 16,
    fontWeight: '900',
    color: '#2F4F00',
  },
  scoreBadgeMax: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2F4F00',
  },
  summaryDesc: {
    fontSize: 12.5,
    lineHeight: 18,
    color: '#5A5D54',
  },
  compactRowSection: {
    gap: 8,
  },
  pillRow: {
    gap: 8,
  },
  filterPill: {
    minHeight: 36,
    maxWidth: 210,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: '#F4F6F0',
    borderWidth: 1,
    borderColor: '#E2E6DC',
    justifyContent: 'center',
  },
  filterPillActive: {
    backgroundColor: '#EFFCD3',
    borderColor: '#2F4F00',
  },
  filterPillText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#5A5D54',
  },
  filterPillTextActive: {
    color: '#121212',
    fontWeight: '800',
  },
  findingsSection: {
    gap: 10,
  },
  findingsHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5A5D54',
    letterSpacing: 0.5,
  },
  findingsList: {
    gap: 10,
  },
  findingCard: {
    ...SurfacePresets.cardStatic,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: Radius.md,
    padding: 14,
  },
  findingIconBlock: {
    marginTop: 2,
  },
  findingContent: {
    flex: 1,
    gap: 4,
  },
  findingTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  findingSectionName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#121212',
  },
  findingTypeBadge: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radius.sm,
  },
  findingTypeStrength: {
    backgroundColor: '#EFFCD3',
    color: '#2F4F00',
  },
  findingTypeTip: {
    backgroundColor: '#FFF8E1',
    color: '#8A6508',
  },
  findingMessage: {
    fontSize: 12,
    lineHeight: 17,
    color: '#343830',
  },
  suggestionBox: {
    ...SurfacePresets.inset,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    padding: 9,
    borderRadius: Radius.sm,
    marginTop: 4,
  },
  suggestionText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16,
    color: '#2F4F00',
    fontWeight: '500',
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F4F6F0',
    gap: 8,
  },
  inlineNoticeWarn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#FFF8E1',
    borderWidth: 1,
    borderColor: '#F3E3A7',
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  inlineNoticeWarnText: {
    flex: 1,
    fontSize: 11.5,
    color: '#7A5806',
    fontWeight: '600',
  },
  skeletonIcon: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#E8ECE1',
    marginTop: 2,
  },
  skeletonBadge: {
    width: 56,
    height: 18,
    borderRadius: Radius.sm,
    backgroundColor: '#EEF2E6',
  },
  skeletonLine: {
    height: 11,
    borderRadius: 6,
    backgroundColor: '#E8ECE1',
  },
  chatButton: {
    minHeight: 48,
    backgroundColor: '#121212',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: Radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  disabledBtn: {
    opacity: 0.65,
  },
  chatButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  secondaryLinkBtn: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5A5D54',
  },
  pressedFade: {
    opacity: 0.82,
  },
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 2,
  } as any,
});
