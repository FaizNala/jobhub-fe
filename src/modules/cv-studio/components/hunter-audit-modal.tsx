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
  Check,
  CheckCircle2,
  Coins,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react-native';
import { Colors, Radius, SurfacePresets } from '@/constants/theme';
import { AdaptiveModal } from '@/components/organisms/adaptive-modal';
import { useResponsive } from '@/hooks/use-responsive';
import {
  Body,
  DisplayText,
  Heading,
  Label,
  Text,
} from '@/components/atoms/typography';
import { useAuthStore } from '@/modules/auth/auth.store';
import { useHunterLaunchStore } from '@/modules/hunter/hunter-launch.store';
import type { TabKey } from './cv-builder-modal';
import { useApplyAuditFixes, useCvAudits, useRunCvAudit } from '../cv.hooks';
import type {
  CandidateProfile,
  CvAudit,
  CvAuditRewrite,
  CvDocumentKind,
  CvHealthMetrics,
} from '../cv.types';

export interface HunterAuditModalProps {
  visible: boolean;
  metrics: CvHealthMetrics | null;
  currentProfile?: CandidateProfile | null;
  cvDocumentId?: string;
  cvLabel?: string;
  cvVersion?: number;
  cvKind?: CvDocumentKind;
  targetVacancyId?: string;
  targetVacancyLabel?: string;
  isReadOnly?: boolean;
  onOpenEditor?: (step: TabKey) => void;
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

function mapRewriteToEditorStep(rw: CvAuditRewrite): TabKey {
  const t = (rw.targetType || rw.section || '').toLowerCase();
  if (t.includes('proj')) return 'projects';
  if (t.includes('exp')) return 'experience';
  if (t.includes('edu')) return 'education';
  if (t.includes('org')) return 'organizations';
  if (t.includes('cert')) return 'certifications';
  if (t.includes('skill')) return 'skills';
  return 'identity';
}

function normalizeText(value: string | undefined | null): string {
  return (value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function isRewriteAlreadyApplied(
  rw: CvAuditRewrite,
  profile?: CandidateProfile | null
): boolean {
  if (!profile) return false;
  const suggested = normalizeText(rw.suggested);
  if (!suggested) return false;
  const t = (rw.targetType || '').toLowerCase();

  if (t === 'headline') return normalizeText(profile.headline) === suggested;
  if (t === 'summary') return normalizeText(profile.summary).includes(suggested);
  if (t === 'experience') {
    const matched = rw.sourceId
      ? profile.experiences.filter((e) => e.id === rw.sourceId)
      : profile.experiences;
    const pool = matched.length > 0 ? matched : profile.experiences;
    return pool.some((e) => (e.highlights ?? []).some((h) => normalizeText(h) === suggested));
  }
  if (t === 'project') {
    const matched = rw.sourceId
      ? profile.projects.filter((p) => p.id === rw.sourceId)
      : profile.projects;
    const pool = matched.length > 0 ? matched : profile.projects;
    return pool.some((p) => (p.highlights ?? []).some((h) => normalizeText(h) === suggested));
  }
  return (
    normalizeText(profile.headline) === suggested ||
    normalizeText(profile.summary).includes(suggested) ||
    profile.experiences.some((e) => (e.highlights ?? []).some((h) => normalizeText(h) === suggested)) ||
    profile.projects.some((p) => (p.highlights ?? []).some((h) => normalizeText(h) === suggested))
  );
}

export const HunterAuditModal: React.FC<HunterAuditModalProps> = ({
  visible,
  metrics,
  currentProfile,
  cvDocumentId,
  cvLabel,
  cvVersion,
  cvKind,
  targetVacancyId,
  targetVacancyLabel,
  isReadOnly = false,
  onOpenEditor,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const reducedMotion = useReducedMotion();
  const walletCredits = useAuthStore((s) => s.wallet?.availableCredits ?? 0);
  const isTailoredLocked = Boolean(cvKind === 'tailored' && targetVacancyId);
  const effectiveVacancyId = isTailoredLocked ? targetVacancyId : undefined;

  const [selectedAuditId, setSelectedAuditId] = useState<string | null>(null);
  const [appliedIndices, setAppliedIndices] = useState<Record<number, boolean>>({});
  const [applyingIdx, setApplyingIdx] = useState<number | null>(null);
  const [lastAppliedVersion, setLastAppliedVersion] = useState<number | null>(null);
  const [applyNotice, setApplyNotice] = useState<{ kind: 'ok' | 'warn'; text: string } | null>(null);

  const { audits, meta, refresh: refreshAudits } = useCvAudits(visible, cvDocumentId);

  const {
    latestOutcome,
    isRunning,
    isInsufficientCredits,
    isConflictInProgress,
    requiredCredits,
    error: runError,
    runAudit,
    clearAuditRun,
  } = useRunCvAudit();

  const { applyFixes, isApplying } = useApplyAuditFixes();

  const scopeKey = `${visible ? 'open' : 'closed'}::${cvDocumentId ?? 'primary'}`;
  const [lastScopeKey, setLastScopeKey] = useState(scopeKey);
  if (scopeKey !== lastScopeKey) {
    setLastScopeKey(scopeKey);
    setSelectedAuditId(null);
    setAppliedIndices({});
    setApplyingIdx(null);
    setLastAppliedVersion(null);
    setApplyNotice(null);
  }

  useEffect(() => {
    clearAuditRun();
  }, [clearAuditRun, cvDocumentId, visible]);

  const scopedAudits = useMemo(
    () => audits.filter((item) => (item.vacancyId ?? undefined) === effectiveVacancyId),
    [audits, effectiveVacancyId]
  );

  const activeAudit: CvAudit | null = useMemo(() => {
    if (selectedAuditId) {
      const match = scopedAudits.find((item) => item.id === selectedAuditId);
      if (match) return match;
    }
    if (
      latestOutcome?.audit &&
      (!cvDocumentId ||
        !latestOutcome.audit.cvDocumentId ||
        latestOutcome.audit.cvDocumentId === cvDocumentId) &&
      (latestOutcome.audit.vacancyId ?? undefined) === effectiveVacancyId
    ) {
      return latestOutcome.audit;
    }
    return scopedAudits[0] ?? null;
  }, [cvDocumentId, effectiveVacancyId, latestOutcome, scopedAudits, selectedAuditId]);

  const recentAudits = useMemo(() => scopedAudits.slice(0, 5), [scopedAudits]);

  const appliedFixCount = useMemo(() => {
    if (!activeAudit) return 0;
    const set = new Set<number>(activeAudit.appliedIndices ?? []);
    Object.entries(appliedIndices).forEach(([k, v]) => {
      if (v) set.add(Number(k));
    });
    return set.size;
  }, [activeAudit, appliedIndices]);
  const previousComparableAudit = useMemo(() => {
    if (!activeAudit) return null;
    const activeIdx = audits.findIndex((item) => item.id === activeAudit.id);
    const pool = activeIdx >= 0 ? audits.slice(activeIdx + 1) : audits;
    return (
      pool.find(
        (item) =>
          item.id !== activeAudit.id &&
          (item.cvDocumentId ?? null) === (activeAudit.cvDocumentId ?? null) &&
          (item.vacancyId ?? null) === (activeAudit.vacancyId ?? null)
      ) ?? null
    );
  }, [activeAudit, audits]);
  const scoreDeltaMeta = useMemo(() => {
    if (!activeAudit || !previousComparableAudit) return null;
    const currRubric = activeAudit.result.rubricVersion ?? '';
    const prevRubric = previousComparableAudit.result.rubricVersion ?? '';
    if (currRubric !== prevRubric) {
      return { text: 'Scored with updated rubric', positive: false };
    }
    const diff = activeAudit.result.overallScore - previousComparableAudit.result.overallScore;
    if (diff > 0) return { text: `+${diff} vs previous run`, positive: true };
    if (diff < 0) return { text: `${diff} vs previous run`, positive: false };
    return { text: 'No change vs previous run', positive: false };
  }, [activeAudit, previousComparableAudit]);

  const availableCredits = meta?.availableCredits ?? walletCredits;
  const estimatedCredits = meta?.estimatedCredits ?? 5;
  const isAiConfigured = meta?.aiConfigured ?? true;

  if (!metrics) return null;

  const baseAuditVer = Math.max(
    activeAudit?.cvVersion ?? 0,
    activeAudit?.appliedCvVersion ?? 0,
    lastAppliedVersion ?? 0
  );
  const isAuditOutdated = Boolean(
    activeAudit &&
      ((activeAudit.isStale && lastAppliedVersion === null) ||
        (typeof cvVersion === 'number' && baseAuditVer > 0 && cvVersion > baseAuditVer))
  );
  // Keep remaining rewrite Apply buttons visible even after applying one rewrite bumps cvVersion.
  const canApplyToCv = Boolean(!isReadOnly && activeAudit?.canApply !== false);

  const findJobLabel = (vacancyId: string | null, audit?: CvAudit | null) => {
    if (!vacancyId) return 'General CV Profile';
    if (audit?.vacancyTitle) {
      return audit.vacancyCompany
        ? `${audit.vacancyTitle} @ ${audit.vacancyCompany}`
        : audit.vacancyTitle;
    }
    if (vacancyId === targetVacancyId && targetVacancyLabel) {
      return targetVacancyLabel;
    }
    return `Vacancy #${vacancyId}`;
  };

  const handleRunAudit = async () => {
    if (isInsufficientCredits) {
      Haptics.selectionAsync().catch(() => {});
      clearAuditRun();
      onClose();
      router.push('/billing' as any);
      return;
    }

    if (isRunning || !isAiConfigured) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setApplyNotice(null);
    setAppliedIndices({});
    setLastAppliedVersion(null);
    try {
      const outcome = await runAudit({
        vacancyId: effectiveVacancyId,
        cvDocumentId,
      });
      setSelectedAuditId(outcome.audit.id);
    } catch {
      // Handled by runError / isInsufficientCredits / isConflictInProgress banner
    }
  };

  const handleLaunchHunterChat = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const scopedVacId = activeAudit?.vacancyId ?? effectiveVacancyId;
    const roleLabel = scopedVacId ? findJobLabel(scopedVacId, activeAudit) : undefined;
    const resolvedCvLabel = cvLabel?.trim() || 'CV Studio Profile';
    const contextLabel =
      roleLabel && cvDocumentId
        ? `${resolvedCvLabel} · ${roleLabel}`
        : roleLabel
          ? `Audit: ${roleLabel}`
          : resolvedCvLabel;
    const draft = activeAudit
      ? activeAudit.result.bulletRewrites.length > 0
        ? 'Help me apply the strongest improvements from this Deep CV Audit and tighten my weakest bullets.'
        : 'Help me improve this CV based on the gaps and missing keywords in this Deep CV Audit.'
      : undefined;

    const sessionTitle = activeAudit
      ? `Audit ${activeAudit.result.overallScore}/100 · ${roleLabel || resolvedCvLabel}`
      : contextLabel;

    useHunterLaunchStore.getState().queueLaunch({
      title: sessionTitle,
      initialDraft: draft,
      focus: {
        kind: roleLabel && cvDocumentId ? 'dual' : 'cv',
        ...(cvDocumentId ? { cvDocumentId, cvLabel: resolvedCvLabel } : {}),
        ...(scopedVacId ? { vacancyId: scopedVacId } : {}),
        ...(activeAudit ? { auditId: activeAudit.id } : {}),
        label: contextLabel,
      },
    });
    onClose();
    router.push('/agent' as any);
  };

  const handleApplyRewrite = async (idx: number) => {
    if (!activeAudit || !canApplyToCv || isApplying) return;
    setApplyNotice(null);
    setApplyingIdx(idx);
    Haptics.selectionAsync().catch(() => {});
    try {
      const expectedVersion =
        typeof cvVersion === 'number' || lastAppliedVersion !== null
          ? Math.max(cvVersion ?? 0, lastAppliedVersion ?? 0)
          : undefined;
      const res = await applyFixes({
        auditId: activeAudit.id,
        dto: {
          rewriteIndices: [idx],
          ...(expectedVersion && expectedVersion > 0 ? { expectedVersion } : {}),
        },
      });
      if (res.appliedRewrites.includes(idx)) {
        setAppliedIndices((prev) => ({ ...prev, [idx]: true }));
        if (typeof res.version === 'number') {
          setLastAppliedVersion(res.version);
        }
        setApplyNotice({ kind: 'ok', text: 'Rewrite applied to your CV (0 credits).' });
      } else {
        const reason = res.skippedRewrites.find((s) => s.index === idx)?.reason;
        const msg =
          reason === 'unverified_claim'
            ? 'Skipped because this rewrite contains unverified numeric or skill claims.'
            : reason === 'empty_suggestion'
              ? 'This suggestion is empty and cannot be applied.'
              : 'Could not match that sentence automatically. Use Fix with Hunter or Edit CV instead.';
        setApplyNotice({ kind: 'warn', text: msg });
      }
    } catch (err: any) {
      setApplyNotice({
        kind: 'warn',
        text: err?.message || 'Could not apply rewrite right now.',
      });
    } finally {
      setApplyingIdx(null);
    }
  };

  const handleLaunchHunterForBullet = (rw: CvAuditRewrite) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    const scopedVacId = activeAudit?.vacancyId ?? effectiveVacancyId;
    const roleLabel = scopedVacId ? findJobLabel(scopedVacId, activeAudit) : undefined;
    const resolvedCvLabel = cvLabel?.trim() || 'CV Studio Profile';
    const contextLabel =
      roleLabel && cvDocumentId
        ? `${resolvedCvLabel} · ${roleLabel}`
        : roleLabel
          ? `Audit: ${roleLabel}`
          : resolvedCvLabel;
    const sessionTitle = activeAudit
      ? `Audit ${activeAudit.result.overallScore}/100 · ${roleLabel || resolvedCvLabel}`
      : contextLabel;
    const draft = `This ${rw.section} bullet needs verified numbers before applying: "${rw.original}". Ask me for the real figures (or help rewrite it qualitatively without inventing metrics).`;

    useHunterLaunchStore.getState().queueLaunch({
      title: sessionTitle,
      initialDraft: draft,
      focus: {
        kind: roleLabel && cvDocumentId ? 'dual' : 'cv',
        ...(cvDocumentId ? { cvDocumentId, cvLabel: resolvedCvLabel } : {}),
        ...(scopedVacId ? { vacancyId: scopedVacId } : {}),
        ...(activeAudit ? { auditId: activeAudit.id } : {}),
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
      : `${metrics.completedSections}/${metrics.totalSections}`;
  const displayHeadline = isRunning
    ? effectiveVacancyId
      ? findJobLabel(effectiveVacancyId)
      : 'Analyzing Profile & Impact'
    : activeAudit
      ? findJobLabel(activeAudit.vacancyId, activeAudit)
      : isTailoredLocked && targetVacancyId
        ? findJobLabel(targetVacancyId)
        : metrics.completedSections >= metrics.totalSections
          ? 'Ready for Deep Audit'
          : 'Complete Core Sections';
  const auditModeTag =
    isTailoredLocked ||
    activeAudit?.result.scoreMode === 'vacancy_match' ||
    activeAudit?.vacancyId
      ? 'ROLE FIT'
      : 'GENERAL CV';
  const displaySubline = isRunning
    ? 'REVIEWING YOUR CV'
    : activeAudit
      ? `AI DEEP AUDIT · ${auditModeTag} · ${activeAudit.costCredits} CREDITS${isAuditOutdated ? ' · OUTDATED' : ''}`
      : 'PROFILE CHECKLIST';
  const displaySummary = isRunning
    ? 'Scanning role alignment, keywords, and measurable impact across your experience.'
    : activeAudit
      ? activeAudit.result.summary
      : 'Checklist of core CV sections. Run Deep CV Audit for an AI quality score and tailored rewrite suggestions.';

  const showFixAsPrimary = Boolean(activeAudit && !isAuditOutdated && !isRunning && !isInsufficientCredits);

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
              <Sparkles size={14} color="#2F4F00" />
              <Label style={styles.hunterBadgeText}>DEEP CV AUDIT</Label>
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
          {/* Score Summary Box */}
          <View style={styles.summaryBox}>
            <View style={styles.summaryTop}>
              <View style={styles.flexOne}>
                <Label style={styles.summarySub}>{displaySubline}</Label>
                <Heading style={styles.summaryLevel}>{displayHeadline}</Heading>
              </View>
              <View style={styles.scoreBadge}>
                <DisplayText style={styles.scoreBadgeNumber}>{displayScore}</DisplayText>
                {activeAudit ? <Text style={styles.scoreBadgeMax}>/100</Text> : null}
              </View>
            </View>
            <Body style={styles.summaryDesc}>{displaySummary}</Body>
            {activeAudit && !isRunning && scoreDeltaMeta ? (
              <Label
                style={[
                  styles.deltaNote,
                  !scoreDeltaMeta.positive && styles.deltaNoteMuted,
                ]}
              >
                {scoreDeltaMeta.text}
              </Label>
            ) : null}
          </View>

          {isReadOnly ? (
            <View style={styles.inlineNoticeWarn}>
              <AlertCircle size={14} color="#8A6508" />
              <Body style={styles.inlineNoticeWarnText}>
                This CV is read-only under your current plan. You can review audits, or upgrade to apply fixes.
              </Body>
            </View>
          ) : null}

          {isAuditOutdated ? (
            <View style={styles.inlineNoticeWarn}>
              <AlertCircle size={14} color="#8A6508" />
              <Body style={styles.inlineNoticeWarnText}>
                This CV was edited after this audit. Re-run to refresh the score and rewrites.
              </Body>
            </View>
          ) : activeAudit && appliedFixCount > 0 ? (
            <View style={styles.inlineNoticeOk}>
              <CheckCircle2 size={14} color="#2F4F00" />
              <Body style={styles.inlineNoticeOkText}>
                {appliedFixCount}/{Math.max(appliedFixCount, activeAudit.result.bulletRewrites.length)} fixes applied. Re-run audit when you&apos;re ready to refresh your score.
              </Body>
            </View>
          ) : null}

          {/* Scoped Saved History (strictly matching active CV + scope) */}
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
                    onPress={() => {
                      setSelectedAuditId(item.id);
                      setAppliedIndices({});
                      setLastAppliedVersion(null);
                      setApplyNotice(null);
                    }}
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

          {/* Findings List */}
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
                    {activeAudit.result.bulletRewrites.length === 0 ? (
                      <View style={styles.findingCard}>
                        <View style={styles.findingIconBlock}>
                          <AlertCircle size={16} color="#5A5D54" />
                        </View>
                        <View style={styles.findingContent}>
                          <Heading style={styles.findingSectionName}>No automatic rewrites</Heading>
                          <Body style={styles.findingMessage}>
                            No 1-click rewrites passed accuracy checks for this run. Some bullets may need real scope or figures from you.
                          </Body>
                          <View style={styles.rewriteActionsRow}>
                            <Pressable
                              onPress={handleLaunchHunterChat}
                              style={pressableStyle([
                                styles.rewriteActionBtn,
                                styles.rewriteActionPrimary,
                              ])}
                              accessibilityRole="button"
                              accessibilityLabel="Tighten bullets with Hunter"
                            >
                              <Bot size={13} color="#FFFFFF" />
                              <Label style={styles.rewriteActionPrimaryText}>
                                Tighten bullets with Hunter
                              </Label>
                            </Pressable>
                          </View>
                        </View>
                      </View>
                    ) : null}
                    {activeAudit.result.bulletRewrites.map((rw, idx) => {
                      const hasUnverified =
                        rw.verified === false ||
                        (Array.isArray(rw.unverifiedClaims) && rw.unverifiedClaims.length > 0);
                      const isApplied = Boolean(
                        appliedIndices[idx] ||
                          activeAudit.appliedIndices?.includes(idx) ||
                          isRewriteAlreadyApplied(rw, currentProfile)
                      );
                      return (
                        <View key={`rw-${idx}`} style={styles.findingCard}>
                          <View style={styles.findingIconBlock}>
                            <ArrowUpRight size={16} color="#2F4F00" />
                          </View>
                          <View style={styles.findingContent}>
                            <View style={styles.findingTitleRow}>
                              <Heading style={styles.findingSectionName}>
                                {rw.section
                                  ? `${rw.section.charAt(0).toUpperCase()}${rw.section.slice(1)}`
                                  : 'Section'}
                              </Heading>
                              <Label
                                style={[
                                  styles.findingTypeBadge,
                                  hasUnverified ? styles.findingTypeTip : styles.findingTypeStrength,
                                ]}
                              >
                                {hasUnverified ? 'CHECK NUMBERS' : 'REWRITE'}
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
                            {hasUnverified ? (
                              <Body style={styles.unverifiedText}>
                                Verify before applying: {rw.unverifiedClaims?.join(', ')}
                              </Body>
                            ) : null}

                            {canApplyToCv ? (
                              <View style={styles.rewriteActionsRow}>
                                {hasUnverified && !isApplied ? (
                                  <Pressable
                                    onPress={() => handleLaunchHunterForBullet(rw)}
                                    style={pressableStyle([
                                      styles.rewriteActionBtn,
                                      styles.rewriteActionPrimary,
                                    ])}
                                    accessibilityRole="button"
                                    accessibilityLabel="Add verified numbers with Hunter"
                                  >
                                    <Bot size={13} color="#FFFFFF" />
                                    <Label style={styles.rewriteActionPrimaryText}>
                                      Add numbers with Hunter
                                    </Label>
                                  </Pressable>
                                ) : (
                                  <Pressable
                                    disabled={isApplying || isApplied}
                                    onPress={() => void handleApplyRewrite(idx)}
                                    style={pressableStyle(
                                      [
                                        styles.rewriteActionBtn,
                                        styles.rewriteActionPrimary,
                                        (isApplying || isApplied) && styles.disabledBtn,
                                      ],
                                      isApplying || isApplied
                                    )}
                                    accessibilityRole="button"
                                    accessibilityLabel={
                                      isApplied ? 'Rewrite applied' : 'Apply rewrite at 0 credits'
                                    }
                                  >
                                    {applyingIdx === idx ? (
                                      <ActivityIndicator size="small" color="#FFFFFF" />
                                    ) : isApplied ? (
                                      <Check size={13} color="#FFFFFF" />
                                    ) : (
                                      <Sparkles size={13} color="#FFFFFF" />
                                    )}
                                    <Label style={styles.rewriteActionPrimaryText}>
                                      {applyingIdx === idx
                                        ? 'Applying...'
                                        : isApplied
                                          ? 'Applied'
                                          : 'Apply · 0 cr'}
                                    </Label>
                                  </Pressable>
                                )}

                                {hasUnverified && onOpenEditor ? (
                                  <Pressable
                                    onPress={() => onOpenEditor(mapRewriteToEditorStep(rw))}
                                    style={pressableStyle(styles.rewriteEditLink)}
                                    accessibilityRole="button"
                                    accessibilityLabel="Edit this section manually in CV Builder"
                                  >
                                    <Pencil size={12} color="#5A5D54" />
                                    <Label style={styles.rewriteEditLinkText}>Edit manually</Label>
                                  </Pressable>
                                ) : null}
                              </View>
                            ) : null}
                          </View>
                        </View>
                      );
                    })}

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
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                            {activeAudit.result.missingKeywords.map((kw, kwIdx) => (
                              <View key={`kw-${kwIdx}`} style={styles.filterPill}>
                                <Label style={styles.filterPillText}>{kw}</Label>
                              </View>
                            ))}
                          </View>
                          <Body style={styles.summaryDesc}>
                            Add matching skills with concrete project or role evidence via Edit CV or Hunter.
                          </Body>
                        </View>
                      </View>
                    ) : null}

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

        {/* Action-First Footer */}
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom + 14, 18) }]}>
          {applyNotice ? (
            <View
              style={
                applyNotice.kind === 'ok' ? styles.inlineNoticeOk : styles.inlineNoticeWarn
              }
              accessibilityLiveRegion="polite"
            >
              {applyNotice.kind === 'ok' ? (
                <CheckCircle2 size={14} color="#2F4F00" />
              ) : (
                <AlertCircle size={14} color="#8A6508" />
              )}
              <Body
                style={
                  applyNotice.kind === 'ok'
                    ? styles.inlineNoticeOkText
                    : styles.inlineNoticeWarnText
                }
              >
                {applyNotice.text}
              </Body>
            </View>
          ) : null}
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
          ) : isConflictInProgress ? (
            <View style={styles.inlineNoticeWarn} accessibilityLiveRegion="polite">
              <AlertCircle size={14} color="#8A6508" />
              <Body style={styles.inlineNoticeWarnText}>
                A review is already running for this CV. Refresh to check the result.
              </Body>
              <Pressable
                onPress={() => {
                  clearAuditRun();
                  void refreshAudits();
                }}
                accessibilityRole="button"
                accessibilityLabel="Refresh audit history"
              >
                <Label style={styles.refreshLink}>Refresh</Label>
              </Pressable>
            </View>
          ) : runError ? (
            <View style={styles.inlineNoticeWarn} accessibilityLiveRegion="polite">
              <AlertCircle size={14} color="#8A6508" />
              <Body style={styles.inlineNoticeWarnText}>{runError}</Body>
            </View>
          ) : null}

          {showFixAsPrimary ? (
            <>
              <Pressable
                onPress={handleLaunchHunterChat}
                style={pressableStyle(styles.chatButton)}
                accessibilityRole="button"
                accessibilityLabel="Fix CV with Hunter using this audit"
              >
                <Bot size={16} color="#FFFFFF" />
                <Label style={styles.chatButtonText}>FIX WITH HUNTER</Label>
              </Pressable>

              <View style={styles.secondaryFooterRow}>
                <Pressable
                  disabled={isRunning || !isAiConfigured}
                  onPress={handleRunAudit}
                  style={pressableStyle(
                    [styles.secondaryActionBtn, (isRunning || !isAiConfigured) && styles.disabledBtn],
                    isRunning || !isAiConfigured
                  )}
                  accessibilityRole="button"
                  accessibilityLabel="Re-run Deep CV Audit"
                >
                  <RefreshCw size={14} color="#121212" />
                  <Label style={styles.secondaryActionText}>
                    Re-audit · ~{estimatedCredits} cr
                  </Label>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <Pressable
                disabled={!isInsufficientCredits && (isRunning || !isAiConfigured)}
                onPress={handleRunAudit}
                style={pressableStyle(
                  [
                    styles.chatButton,
                    !isInsufficientCredits && (isRunning || !isAiConfigured) && styles.disabledBtn,
                  ],
                  !isInsufficientCredits && (isRunning || !isAiConfigured)
                )}
                accessibilityRole="button"
                accessibilityLabel={
                  isInsufficientCredits ? 'Top up credits in Billing' : 'Run Deep CV Audit'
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
                      {isAuditOutdated ? 'RE-RUN DEEP AUDIT' : 'RUN DEEP CV AUDIT'} · ~{estimatedCredits} CREDITS
                    </Label>
                  </>
                )}
              </Pressable>

              <View style={styles.secondaryFooterRow}>
                <Pressable
                  onPress={handleLaunchHunterChat}
                  style={pressableStyle(styles.secondaryActionBtn)}
                  accessibilityRole="button"
                  accessibilityLabel="Open Hunter chat with this CV"
                >
                  <Bot size={14} color="#121212" />
                  <Label style={styles.secondaryActionText}>
                    {activeAudit ? 'Fix with Hunter' : 'Discuss in Hunter'}
                  </Label>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </View>
    </AdaptiveModal>
  );
};

const styles = StyleSheet.create({
  sheetSurfaceMobile: {
    height: '86%',
    maxHeight: '90%',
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
    gap: 14,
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
  deltaNote: {
    alignSelf: 'flex-start',
    fontSize: 11,
    fontWeight: '700',
    color: '#2F4F00',
    backgroundColor: '#E8F3D1',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  deltaNoteMuted: {
    color: '#5A5D54',
    backgroundColor: '#F4F6F0',
  },
  pillRow: {
    gap: 8,
  },
  filterPill: {
    minHeight: 36,
    maxWidth: 230,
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
    gap: 5,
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
    marginTop: 2,
  },
  suggestionText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16,
    color: '#2F4F00',
    fontWeight: '500',
  },
  unverifiedText: {
    fontSize: 11,
    color: '#8A6508',
    fontWeight: '600',
  },
  rewriteActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  rewriteActionBtn: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: '#F4F6F0',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
  },
  rewriteActionPrimary: {
    backgroundColor: '#121212',
    borderColor: '#121212',
  },
  rewriteEditLink: {
    minHeight: 44,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  rewriteEditLinkText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5A5D54',
    textDecorationLine: 'underline',
  },
  rewriteActionPrimaryText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F4F6F0',
    gap: 8,
  },
  secondaryFooterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  secondaryActionBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  secondaryActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#121212',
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
  inlineNoticeOk: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#EFFCD3',
    borderWidth: 1,
    borderColor: '#B8F23E',
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  inlineNoticeOkText: {
    flex: 1,
    fontSize: 11.5,
    color: '#2F4F00',
    fontWeight: '600',
  },
  refreshLink: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#7A5806',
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
    opacity: 0.55,
  },
  chatButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  secondaryLinkBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryLinkText: {
    fontSize: 12.5,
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
