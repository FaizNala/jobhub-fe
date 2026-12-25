import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FileText,
  Mail,
  Printer,
  Share2,
  Trash2,
  X,
} from 'lucide-react-native';
import { AdaptiveModal } from '@/components/organisms/adaptive-modal';
import { CompanyLogo } from '@/components/atoms/company-logo';
import { BadgeChip } from '@/components/atoms/badge-chip';
import { Body, Heading, Label, Text, TextInput } from '@/components/atoms/typography';
import { Colors, ControlPresets, Radius } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { ApiRequestError, extractApiErrorMessage } from '@/services/api/api-client';
import { useCandidateProfile } from '@/modules/cv-studio/cv.hooks';
import {
  useCvDocuments,
  useCvSnapshot,
  useTailorCv,
} from '@/modules/cv-studio/cv-documents.hooks';
import { exportResumePdf, shareResumePdf } from '@/modules/cv-studio/cv-pdf.service';
import type { CandidateProfile, TailorCvOutcome } from '@/modules/cv-studio/cv.types';
import { useHunterLaunchStore } from '@/modules/hunter/hunter-launch.store';
import { StageStepCard } from '@/modules/vacancies/components/stage-step-card';
import { copyEmailDraft, openDraftInGmail } from '../email-draft.actions';
import { hasEmailDraftContent } from '../email-draft.utils';
import { PipelineEmailDraft, PipelineItem, PipelineStage } from '../pipeline.types';

export type TrackerWorkspaceTab = 'cv' | 'progress' | 'spec';

interface PipelineStageModalProps {
  item: PipelineItem | null;
  visible: boolean;
  initialTab?: TrackerWorkspaceTab;
  onClose: () => void;
  onUpdateStage: (
    id: string,
    stage: PipelineStage,
    cvDocumentId?: string,
  ) => Promise<unknown> | void;
  onAddNote: (id: string, note: string) => Promise<unknown> | void;
  onSaveProgress?: (
    id: string,
    currentStage: PipelineStage,
    nextStage: PipelineStage,
    note?: string,
    emailDraft?: PipelineEmailDraft,
    cvDocumentId?: string,
  ) => Promise<unknown> | void;
  onRemove?: (id: string) => Promise<unknown> | void;
}

const STAGES: { id: PipelineStage; label: string }[] = [
  { id: 'scouted', label: 'Scouted' },
  { id: 'shortlisted', label: 'Shortlist' },
  { id: 'applied', label: 'Applied' },
  { id: 'interviewing', label: 'Interview' },
  { id: 'offered', label: 'Offer' },
  { id: 'rejected', label: 'Closed' },
];

const WORKSPACE_TABS: { id: TrackerWorkspaceTab; label: string }[] = [
  { id: 'cv', label: 'CV & Apply' },
  { id: 'progress', label: 'Progress' },
  { id: 'spec', label: 'Job Spec' },
];

function getStageBadgeMeta(stage: PipelineStage) {
  switch (stage) {
    case 'offered':
      return { label: 'OFFER', bg: '#B8F23E', border: '#98DA18', text: '#121212' };
    case 'interviewing':
      return { label: 'INTERVIEW', bg: '#E7F6C4', border: '#C5E68B', text: '#1E4600' };
    case 'applied':
      return { label: 'APPLIED', bg: '#121212', border: '#121212', text: '#FFFFFF' };
    case 'shortlisted':
      return { label: 'SHORTLIST', bg: '#FFFFFF', border: '#8E9487', text: '#121212' };
    case 'rejected':
      return { label: 'CLOSED', bg: '#FEE2E2', border: '#FCA5A5', text: '#991B1B' };
    case 'scouted':
    default:
      return { label: 'SCOUTED', bg: '#F4F6F0', border: '#D5DACD', text: '#5A5D54' };
  }
}

export function PipelineStageModal(props: PipelineStageModalProps) {
  if (!props.visible || !props.item) return null;
  // Key on stable item.id so background refetches never wipe unsaved note, draft, or focus edits.
  return <PipelineStageModalBody key={props.item.id} {...props} />;
}

function PipelineStageModalBody({
  item,
  visible,
  initialTab,
  onClose,
  onUpdateStage,
  onAddNote,
  onSaveProgress,
  onRemove,
}: PipelineStageModalProps) {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();

  const currentItem = item!;
  const isPreApply =
    !currentItem.appliedCvSnapshotId &&
    (currentItem.stage === 'scouted' || currentItem.stage === 'shortlisted');

  const [activeTab, setActiveTab] = useState<TrackerWorkspaceTab>(
    initialTab ?? (isPreApply ? 'cv' : 'progress'),
  );
  const [lastInitialTab, setLastInitialTab] = useState<TrackerWorkspaceTab | undefined>(
    initialTab,
  );
  if (initialTab !== lastInitialTab) {
    setLastInitialTab(initialTab);
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }

  // CV & Tailor state
  const { profile } = useCandidateProfile();
  const { documents, isLoading: isLoadingCvs } = useCvDocuments(
    visible && !currentItem.appliedCvSnapshotId,
  );
  const tailorCv = useTailorCv();
  const snapshotQuery = useCvSnapshot(
    currentItem.appliedCvSnapshotId ?? null,
    Boolean(visible && activeTab === 'cv' && currentItem.appliedCvSnapshotId),
  );

  // Never list tailored CVs created for other companies or vacancies.
  const eligibleCvs = useMemo(() => {
    const filtered = documents.filter(
      d =>
        d.kind === 'base' ||
        (d.kind === 'tailored' && d.targetVacancyId === currentItem.job.id),
    );
    return [...filtered].sort((a, b) => {
      const rank = (d: typeof a) => {
        if (d.kind === 'tailored' && d.targetVacancyId === currentItem.job.id) return 0;
        if (d.kind === 'base' && d.isPrimary) return 1;
        return 2;
      };
      return rank(a) - rank(b);
    });
  }, [documents, currentItem.job.id]);

  const baseCvs = useMemo(
    () => eligibleCvs.filter(d => d.kind === 'base' && !d.isReadOnly),
    [eligibleCvs],
  );
  const existingTailored = useMemo(
    () =>
      eligibleCvs.find(
        d => d.kind === 'tailored' && d.targetVacancyId === currentItem.job.id,
      ) ?? null,
    [eligibleCvs, currentItem.job.id],
  );

  const defaultCvId =
    existingTailored?.id ||
    (currentItem.cvDocumentId &&
    eligibleCvs.some(d => d.id === currentItem.cvDocumentId)
      ? currentItem.cvDocumentId
      : '') ||
    eligibleCvs.find(d => d.id === currentItem.job.matchMeta?.matchedCvId)?.id ||
    eligibleCvs.find(d => d.isPrimary)?.id ||
    eligibleCvs[0]?.id ||
    '';

  const [selectedCvId, setSelectedCvId] = useState<string>('');
  const [sourceCvId, setSourceCvId] = useState<string>('');
  const [showFocusInput, setShowFocusInput] = useState(false);
  const [focusInstructions, setFocusInstructions] = useState('');
  const [tailorOutcome, setTailorOutcome] = useState<TailorCvOutcome | null>(null);
  const [tailorError, setTailorError] = useState<string | null>(null);
  const [isInsufficientCredits, setIsInsufficientCredits] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);

  const effectiveCvId = selectedCvId || defaultCvId;
  const selectedDoc = eligibleCvs.find(d => d.id === effectiveCvId) ?? null;
  const effectiveSourceCv =
    baseCvs.find(d => d.id === sourceCvId) ??
    baseCvs.find(d => d.id === effectiveCvId) ??
    baseCvs.find(d => d.isPrimary) ??
    baseCvs[0] ??
    null;

  // Progress state
  const [selectedStage, setSelectedStage] = useState<PipelineStage>(currentItem.stage);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [noteText, setNoteText] = useState('');
  const [draftTo, setDraftTo] = useState(currentItem.emailDraft?.to ?? '');
  const [draftSubject, setDraftSubject] = useState(currentItem.emailDraft?.subject ?? '');
  const [draftBody, setDraftBody] = useState(currentItem.emailDraft?.body ?? '');
  const [isDraftExpanded, setIsDraftExpanded] = useState(() =>
    hasEmailDraftContent(currentItem.emailDraft),
  );
  const [copiedDraft, setCopiedDraft] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);

  useEffect(() => {
    if (!copiedDraft) return;
    const timer = setTimeout(() => setCopiedDraft(false), 1800);
    return () => clearTimeout(timer);
  }, [copiedDraft]);

  const stageMeta = getStageBadgeMeta(currentItem.stage);

  const currentDraftPayload: PipelineEmailDraft = {
    to: draftTo.trim(),
    subject: draftSubject.trim(),
    body: draftBody.trim(),
  };
  const draftDirty =
    (currentDraftPayload.to ?? '') !== (currentItem.emailDraft?.to ?? '').trim() ||
    (currentDraftPayload.subject ?? '') !== (currentItem.emailDraft?.subject ?? '').trim() ||
    (currentDraftPayload.body ?? '') !== (currentItem.emailDraft?.body ?? '').trim();
  const hasDraft = hasEmailDraftContent(currentDraftPayload);

  const normalizedDescription = (currentItem.job.description ?? '')
    .toLowerCase()
    .replace(/^[\s•\-*]+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();

  const uniqueRequirements = (currentItem.job.requirements ?? []).filter(req => {
    const cleanReq = req
      .toLowerCase()
      .replace(/^[\s•\-*]+/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleanReq) return false;
    return !normalizedDescription || !normalizedDescription.includes(cleanReq);
  });

  const interviewStages = currentItem.job.interviewStages ?? [];
  const hasDisclosedSalary = /\d/.test(currentItem.job.salary);
  const matchBadgeLabel =
    typeof currentItem.job.matchMeta?.score === 'number' &&
    currentItem.job.matchMeta.score > 0
      ? currentItem.job.matchMeta.matchedCvTitle &&
        !currentItem.job.matchMeta.isFallback
        ? `${currentItem.job.matchMeta.score}% · ${currentItem.job.matchMeta.matchedCvTitle}`
        : `${currentItem.job.matchMeta.score}% match`
      : null;

  const handleTailorInline = async () => {
    if (!effectiveSourceCv || tailorCv.isPending) return;
    setTailorError(null);
    setApplyError(null);
    setIsInsufficientCredits(false);
    try {
      const outcome = await tailorCv.mutateAsync({
        vacancyId: currentItem.job.id,
        sourceCvId: effectiveSourceCv.id,
        customInstructions: focusInstructions.trim() || undefined,
      });
      setTailorOutcome(outcome);
      setSelectedCvId(outcome.cvDocument.id);
      setShowFocusInput(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      // Backend links tailored CV inside tailor transaction, sync client store as well.
      try {
        await onUpdateStage(currentItem.id, currentItem.stage, outcome.cvDocument.id);
      } catch {
        // Non-blocking: backend already links tailored CV on pre-apply items.
      }
    } catch (err) {
      setIsInsufficientCredits(err instanceof ApiRequestError && err.status === 402);
      setTailorError(extractApiErrorMessage(err, 'Could not tailor CV right now.'));
    }
  };

  const handlePreviewDoc = async (docId?: string) => {
    const targetDoc =
      (docId ? eligibleCvs.find(d => d.id === docId) : null) ??
      tailorOutcome?.cvDocument ??
      selectedDoc;
    if (!targetDoc) return;
    Haptics.selectionAsync().catch(() => {});
    if (profile) {
      const ok =
        Platform.OS === 'web'
          ? await exportResumePdf(profile, targetDoc, targetDoc.templateId)
          : await shareResumePdf(profile, targetDoc, targetDoc.templateId);
      if (ok) return;
    }
    onClose();
    router.push(`/cv?cvId=${encodeURIComponent(targetDoc.id)}&view=preview` as any);
  };

  const handleOpenInCvStudio = (cvId: string) => {
    Haptics.selectionAsync().catch(() => {});
    onClose();
    router.push(`/cv?cvId=${encodeURIComponent(cvId)}&view=preview` as any);
  };

  const handleConfirmApply = async () => {
    if (isApplying) return;
    setIsApplying(true);
    setApplyError(null);
    try {
      if (currentItem.job.rawUrl) {
        void WebBrowser.openBrowserAsync(currentItem.job.rawUrl);
      }
      await onUpdateStage(currentItem.id, 'applied', effectiveCvId || undefined);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onClose();
    } catch (err) {
      setApplyError(extractApiErrorMessage(err, 'Could not mark this role as applied.'));
    } finally {
      setIsApplying(false);
    }
  };

  const handleSaveProgress = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      const trimmedNote = noteText.trim();
      const draftUpdate = draftDirty ? currentDraftPayload : undefined;
      if (onSaveProgress) {
        await onSaveProgress(
          currentItem.id,
          currentItem.stage,
          selectedStage,
          trimmedNote || undefined,
          draftUpdate,
          undefined,
        );
      } else {
        if (selectedStage !== currentItem.stage) {
          await onUpdateStage(currentItem.id, selectedStage);
        }
        if (trimmedNote) {
          await onAddNote(currentItem.id, trimmedNote);
        }
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onClose();
    } catch (err) {
      setSaveError(extractApiErrorMessage(err, 'Unable to save stage update.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleAskHunter = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const contextLabel = `${currentItem.job.title} @ ${currentItem.job.company}`;
    useHunterLaunchStore.getState().queueLaunch({
      title: contextLabel,
      focus: {
        kind: 'pipeline',
        pipelineItemId: currentItem.id,
        vacancyId: currentItem.job.id,
        label: contextLabel,
      },
    });
    onClose();
    router.push('/agent' as any);
  };

  const handleCopyDraft = async () => {
    if (!hasDraft) return;
    const ok = await copyEmailDraft(currentDraftPayload);
    if (ok) {
      Haptics.selectionAsync().catch(() => {});
      setCopiedDraft(true);
    }
  };

  const handleOpenGmail = async () => {
    if (!hasDraft) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const res = await openDraftInGmail(currentDraftPayload);
    if (res.copiedFullDraft) {
      setCopiedDraft(true);
    }
  };

  const handleRemove = () => {
    if (!confirmingRemove) {
      Haptics.selectionAsync().catch(() => {});
      setConfirmingRemove(true);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    if (onRemove) {
      onRemove(currentItem.id);
    }
    onClose();
  };

  const tailoredDocForSummary = tailorOutcome?.cvDocument ?? existingTailored;
  const tailoredBeforeScore =
    tailorOutcome?.atsBefore.score ??
    existingTailored?.lastTailorReport?.atsBeforeScore;
  const tailoredAfterScore =
    tailorOutcome?.atsAfter.score ??
    existingTailored?.lastTailorReport?.atsAfterScore;
  const tailoredRationale =
    tailorOutcome?.report.rationale ??
    existingTailored?.lastTailorReport?.rationale;
  const tailoredMissingSkills =
    tailorOutcome?.report.suggestedSkillsToConfirm ??
    existingTailored?.lastTailorReport?.suggestedSkillsToConfirm ??
    [];
  const tailoredUnverifiedClaims =
    tailorOutcome && !tailorOutcome.report.verified
      ? (tailorOutcome.report.unverifiedClaims ?? [])
      : existingTailored?.lastTailorReport &&
          !existingTailored.lastTailorReport.verified
        ? (existingTailored.lastTailorReport.unverifiedClaims ?? [])
        : [];

  const metaParts = [
    currentItem.job.company,
    currentItem.job.location,
    currentItem.job.salary,
  ].filter(Boolean);

  return (
    <AdaptiveModal
      visible={visible}
      onClose={onClose}
      desktopMode="drawer"
      maxWidth={580}
      accessibilityLabel="Close application workspace"
      contentStyle={isDesktop ? styles.drawerSurfaceDesktop : styles.sheetSurfaceMobile}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.sheetContainer}>
        <View style={styles.sheetContent}>
          {/* Fixed Compact Header */}
          <View style={styles.headerRow}>
            <CompanyLogo company={currentItem.job.company} size={40} />
            <View style={styles.headerTitleCol}>
              <Heading style={styles.roleTitle} numberOfLines={2}>
                {currentItem.job.title}
              </Heading>
              <Body style={styles.companyMeta} numberOfLines={1}>
                {metaParts.join(' · ')}
              </Body>
            </View>

            <View
              style={[
                styles.stageBadge,
                { backgroundColor: stageMeta.bg, borderColor: stageMeta.border },
              ]}>
              <Label style={[styles.stageBadgeText, { color: stageMeta.text }]}>
                {stageMeta.label}
              </Label>
            </View>

            <Pressable
              onPress={onClose}
              style={state => [
                styles.closeButton,
                state.pressed && styles.pressedSoft,
                Platform.OS === 'web' && (state as { focused?: boolean }).focused
                  ? styles.webFocusRing
                  : null,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Close application workspace">
              <X size={18} color="#121212" />
            </Pressable>
          </View>

          {/* 3-Tab Segmented Bar */}
          <View style={styles.tabTrack} accessibilityRole="tablist">
            {WORKSPACE_TABS.map(tab => {
              const selected = activeTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setActiveTab(tab.id);
                  }}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  style={state => [
                    styles.tabItem,
                    selected && styles.tabItemActive,
                    state.pressed && !selected && styles.pressedSoft,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
                  ]}>
                  <Label
                    numberOfLines={1}
                    style={[styles.tabText, selected && styles.tabTextActive]}>
                    {tab.label}
                  </Label>
                </Pressable>
              );
            })}
          </View>

          {/* Tab Body */}
          <ScrollView
            style={styles.bodyScrollView}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.bodyScroll}>
            {activeTab === 'cv' ? (
              isPreApply ? (
                <>
                  {/* Eligible CV Picker */}
                  <View style={styles.sectionBlock}>
                    <Label style={styles.sectionLabel}>CV FOR THIS APPLICATION</Label>
                    {isLoadingCvs && eligibleCvs.length === 0 ? (
                      <View style={styles.loadingCard} accessibilityLiveRegion="polite">
                        <ActivityIndicator size="small" color="#121212" />
                        <Body style={styles.mutedBody}>Loading your CV library...</Body>
                      </View>
                    ) : eligibleCvs.length === 0 ? (
                      <View style={styles.insetCard}>
                        <Body style={styles.mutedBody}>
                          No Role CV saved yet. Create one in CV Studio to unlock AI tailoring and CV snapshots.
                        </Body>
                        <Pressable
                          onPress={() => {
                            onClose();
                            router.push('/cv' as any);
                          }}
                          accessibilityRole="button"
                          style={state => [
                            styles.secondaryOutlineBtn,
                            styles.selfStart,
                            state.pressed && styles.pressedSoft,
                            Platform.OS === 'web' && (state as { focused?: boolean }).focused
                              ? styles.webFocusRing
                              : null,
                          ]}>
                          <Label style={styles.secondaryOutlineText}>Open CV Studio</Label>
                        </Pressable>
                      </View>
                    ) : (
                      <View style={styles.cvList}>
                        {eligibleCvs.map(doc => {
                          const active = doc.id === effectiveCvId;
                          const isJobTailored =
                            doc.kind === 'tailored' &&
                            doc.targetVacancyId === currentItem.job.id;
                          const docAts = doc.lastTailorReport?.atsAfterScore;
                          const subtitle = isJobTailored
                            ? typeof docAts === 'number'
                              ? `Tailored for this role · ATS ${docAts}%`
                              : 'Tailored for this role'
                            : doc.isPrimary
                              ? 'Primary Role CV'
                              : doc.targetRole || 'Role CV';
                          return (
                            <Pressable
                              key={doc.id}
                              onPress={() => setSelectedCvId(doc.id)}
                              accessibilityRole="radio"
                              accessibilityState={{ checked: active }}
                              style={state => [
                                styles.cvRow,
                                active && styles.cvRowActive,
                                state.pressed && styles.pressedSoft,
                                Platform.OS === 'web' && (state as { focused?: boolean }).focused
                                  ? styles.webFocusRing
                                  : null,
                              ]}>
                              <View style={styles.cvInfo}>
                                <Body numberOfLines={1} style={styles.cvTitle}>
                                  {doc.title || doc.targetRole || 'Untitled CV'}
                                </Body>
                                <Body numberOfLines={1} style={styles.cvMeta}>
                                  {subtitle}
                                </Body>
                              </View>
                              {active ? (
                                <Check size={16} color="#121212" strokeWidth={2.6} />
                              ) : null}
                            </Pressable>
                          );
                        })}
                      </View>
                    )}
                  </View>

                  {/* Preview Selected Base CV when not shadowed by Tailored Summary */}
                  {selectedDoc &&
                  !(
                    tailoredDocForSummary &&
                    selectedDoc.id === tailoredDocForSummary.id
                  ) ? (
                    <Pressable
                      onPress={() => {
                        void handlePreviewDoc(selectedDoc.id);
                      }}
                      accessibilityRole="button"
                      style={state => [
                        styles.secondaryOutlineBtn,
                        state.pressed && styles.pressedSoft,
                        Platform.OS === 'web' && (state as { focused?: boolean }).focused
                          ? styles.webFocusRing
                          : null,
                      ]}>
                      {Platform.OS === 'web' ? (
                        <Printer size={15} color="#121212" />
                      ) : (
                        <Share2 size={15} color="#121212" />
                      )}
                      <Label style={styles.secondaryOutlineText}>
                        {Platform.OS === 'web'
                          ? 'Preview / Print Selected CV'
                          : 'Preview / Share Selected CV'}
                      </Label>
                    </Pressable>
                  ) : null}

                  {/* Tailored CV Summary Card (when tailored CV exists) */}
                  {tailoredDocForSummary ? (
                    <View style={styles.tailorSummaryCard} accessibilityLiveRegion="polite">
                      <View style={styles.tailorSummaryTop}>
                        <Label style={styles.tailorSummaryTitle}>
                          {tailorOutcome
                            ? tailorOutcome.updated
                              ? 'Tailored CV Refreshed'
                              : 'Tailored CV Ready'
                            : 'Tailored CV Ready'}
                        </Label>
                        {typeof tailoredAfterScore === 'number' ? (
                          <View style={styles.atsPill}>
                            <Label style={styles.atsPillText}>
                              {typeof tailoredBeforeScore === 'number'
                                ? `ATS ${tailoredBeforeScore}% -> ${tailoredAfterScore}%`
                                : `ATS ${tailoredAfterScore}%`}
                            </Label>
                          </View>
                        ) : null}
                      </View>

                      {tailoredRationale ? (
                        <Body style={styles.tailorSummaryMeta} numberOfLines={3}>
                          {tailoredRationale}
                        </Body>
                      ) : null}

                      {tailoredMissingSkills.length > 0 ? (
                        <Body style={styles.tailorSummaryMeta} numberOfLines={2}>
                          {`Missing JD skills to confirm: ${tailoredMissingSkills.slice(0, 5).join(', ')}`}
                        </Body>
                      ) : null}

                      {tailoredUnverifiedClaims.length > 0 ? (
                        <Body style={styles.tailorWarnMeta} numberOfLines={2}>
                          {`Review numeric claims: ${tailoredUnverifiedClaims.slice(0, 4).join(', ')}`}
                        </Body>
                      ) : null}

                      <View style={styles.summaryActionsRow}>
                        <Pressable
                          onPress={() => {
                            void handlePreviewDoc(tailoredDocForSummary.id);
                          }}
                          accessibilityRole="button"
                          style={state => [
                            styles.summaryActionBtn,
                            state.pressed && styles.pressedSoft,
                            Platform.OS === 'web' && (state as { focused?: boolean }).focused
                              ? styles.webFocusRing
                              : null,
                          ]}>
                          <Label style={styles.summaryActionText}>
                            {Platform.OS === 'web' ? 'Preview / Print PDF' : 'Share PDF'}
                          </Label>
                        </Pressable>

                        <Pressable
                          onPress={() => handleOpenInCvStudio(tailoredDocForSummary.id)}
                          accessibilityRole="button"
                          style={state => [
                            styles.summaryActionBtn,
                            state.pressed && styles.pressedSoft,
                            Platform.OS === 'web' && (state as { focused?: boolean }).focused
                              ? styles.webFocusRing
                              : null,
                          ]}>
                          <Label style={styles.summaryActionText}>Edit in CV Studio</Label>
                        </Pressable>
                      </View>
                    </View>
                  ) : null}

                  {/* Tailor CV Action Section */}
                  {baseCvs.length > 0 ? (
                    <View style={styles.sectionBlock}>
                      <Label style={styles.sectionLabel}>AI CV TAILORING</Label>

                      {baseCvs.length > 1 ? (
                        <View style={styles.sourceGroup}>
                          <Body style={styles.fieldHint}>Source Role CV</Body>
                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.sourceChipsRow}>
                            {baseCvs.map(cv => {
                              const active = effectiveSourceCv?.id === cv.id;
                              return (
                                <Pressable
                                  key={cv.id}
                                  onPress={() => setSourceCvId(cv.id)}
                                  accessibilityRole="radio"
                                  accessibilityState={{ checked: active }}
                                  style={state => [
                                    styles.sourceChip,
                                    active && styles.sourceChipActive,
                                    state.pressed && styles.pressedSoft,
                                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                                      ? styles.webFocusRing
                                      : null,
                                  ]}>
                                  <Label
                                    numberOfLines={1}
                                    style={[
                                      styles.sourceChipText,
                                      active && styles.sourceChipTextActive,
                                    ]}>
                                    {cv.title || cv.targetRole || 'Role CV'}
                                  </Label>
                                </Pressable>
                              );
                            })}
                          </ScrollView>
                        </View>
                      ) : null}

                      <Pressable
                        onPress={() => setShowFocusInput(prev => !prev)}
                        accessibilityRole="button"
                        accessibilityState={{ expanded: showFocusInput }}
                        style={state => [
                          styles.focusToggleBtn,
                          state.pressed && styles.pressedSoft,
                          Platform.OS === 'web' && (state as { focused?: boolean }).focused
                            ? styles.webFocusRing
                            : null,
                        ]}>
                        <Label style={styles.focusToggleText}>
                          {showFocusInput
                            ? 'Hide tailoring focus'
                            : 'Add tailoring focus (optional)'}
                        </Label>
                        {showFocusInput ? (
                          <ChevronUp size={15} color="#5A5D54" />
                        ) : (
                          <ChevronDown size={15} color="#5A5D54" />
                        )}
                      </Pressable>

                      {showFocusInput ? (
                        <TextInput
                          value={focusInstructions}
                          onChangeText={setFocusInstructions}
                          placeholder="e.g. Emphasize backend latency & PostgreSQL tuning"
                          placeholderTextColor="#5A5D54"
                          maxLength={400}
                          style={styles.noteInput}
                          accessibilityLabel="Optional tailoring focus instructions"
                        />
                      ) : null}

                      {tailorError ? (
                        <View style={styles.errorBox} accessibilityLiveRegion="polite">
                          <Body style={styles.errorText}>{tailorError}</Body>
                          {isInsufficientCredits ? (
                            <Pressable
                              onPress={() => {
                                onClose();
                                router.push('/billing' as any);
                              }}
                              accessibilityRole="button"
                              style={state => [
                                styles.summaryActionBtn,
                                styles.selfStart,
                                styles.topGapSmall,
                                state.pressed && styles.pressedSoft,
                                Platform.OS === 'web' && (state as { focused?: boolean }).focused
                                  ? styles.webFocusRing
                                  : null,
                              ]}>
                              <Label style={styles.summaryActionText}>Top up in Billing</Label>
                            </Pressable>
                          ) : null}
                        </View>
                      ) : null}

                      <Pressable
                        onPress={() => {
                          void handleTailorInline();
                        }}
                        disabled={tailorCv.isPending}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: tailorCv.isPending }}
                        style={state => [
                          styles.tailorActionBtn,
                          tailorCv.isPending && styles.disabledBtn,
                          state.pressed && !tailorCv.isPending && styles.pressedSoft,
                          Platform.OS === 'web' && (state as { focused?: boolean }).focused
                            ? styles.webFocusRing
                            : null,
                        ]}>
                        {tailorCv.isPending ? (
                          <ActivityIndicator size="small" color="#2F4F00" />
                        ) : (
                          <FileText size={15} color="#2F4F00" strokeWidth={2.2} />
                        )}
                        <Label style={styles.tailorActionText}>
                          {tailorCv.isPending
                            ? 'Tailoring CV...'
                            : existingTailored
                              ? 'Refresh Tailored CV'
                              : 'Tailor CV for this Role'}
                        </Label>
                      </Pressable>

                      <Body style={styles.billingCaption}>
                        Uses AI credits based on actual usage (min 25 cr).
                      </Body>
                    </View>
                  ) : null}
                </>
              ) : currentItem.appliedCvSnapshotId ? (
                <View style={styles.sectionBlock}>
                  <Label style={styles.sectionLabel}>APPLIED CV SNAPSHOT</Label>
                  {snapshotQuery.isPending ? (
                    <View style={styles.loadingCard} accessibilityLiveRegion="polite">
                      <ActivityIndicator size="small" color="#121212" />
                      <Body style={styles.mutedBody}>Loading applied CV snapshot...</Body>
                    </View>
                  ) : snapshotQuery.data ? (
                    <View style={styles.snapshotCard}>
                      <View style={styles.tailorSummaryTop}>
                        <Heading style={styles.snapshotTitle} numberOfLines={2}>
                          {snapshotQuery.data.title || snapshotQuery.data.snapshot.title}
                          {snapshotQuery.data.cvVersion
                            ? ` (v${snapshotQuery.data.cvVersion})`
                            : ''}
                        </Heading>
                        {typeof (currentItem.appliedAtsScore ?? currentItem.atsScore) ===
                        'number' ? (
                          <View style={styles.atsPill}>
                            <Label style={styles.atsPillText}>
                              {`ATS ${currentItem.appliedAtsScore ?? currentItem.atsScore}%`}
                            </Label>
                          </View>
                        ) : null}
                      </View>

                      {snapshotQuery.data.snapshot.headline ? (
                        <Body style={styles.snapshotMeta}>
                          {snapshotQuery.data.snapshot.headline}
                        </Body>
                      ) : null}

                      <Body style={styles.snapshotMeta}>
                        {`Template: ${snapshotQuery.data.templateId.replace(/_/g, ' ')} · ${snapshotQuery.data.snapshot.experiences.length} experience${snapshotQuery.data.snapshot.experiences.length === 1 ? '' : 's'} · ${snapshotQuery.data.snapshot.skills.length} skills`}
                      </Body>

                      {snapshotQuery.data.snapshot.skills.length > 0 ? (
                        <Body style={styles.snapshotSkills} numberOfLines={4}>
                          {snapshotQuery.data.snapshot.skills.join(', ')}
                        </Body>
                      ) : null}

                      <View style={styles.summaryActionsRow}>
                        <Pressable
                          onPress={async () => {
                            const snap = snapshotQuery.data;
                            if (!snap) return;
                            const p = snap.snapshot;
                            const snapProfile: CandidateProfile = {
                              id: snap.id,
                              fullName: p.fullName,
                              headline: p.headline,
                              summary: p.summary,
                              location: p.location,
                              contact: p.contact,
                              skills: p.skills,
                              hardSkills: p.hardSkills,
                              softSkills: p.softSkills,
                              experiences: p.experiences,
                              projects: p.projects,
                              organizations: p.organizations,
                              education: p.education,
                              certifications: p.certifications,
                              updatedAt: snap.createdAt,
                            };
                            Haptics.selectionAsync().catch(() => {});
                            if (Platform.OS === 'web') {
                              await exportResumePdf(snapProfile, null, snap.templateId);
                            } else {
                              await shareResumePdf(snapProfile, null, snap.templateId);
                            }
                          }}
                          accessibilityRole="button"
                          style={state => [
                            styles.summaryActionBtn,
                            state.pressed && styles.pressedSoft,
                            Platform.OS === 'web' && (state as { focused?: boolean }).focused
                              ? styles.webFocusRing
                              : null,
                          ]}>
                          <Label style={styles.summaryActionText}>
                            {Platform.OS === 'web' ? 'Print / Save PDF' : 'Share PDF'}
                          </Label>
                        </Pressable>

                        {currentItem.cvDocumentId ? (
                          <Pressable
                            onPress={() => handleOpenInCvStudio(currentItem.cvDocumentId!)}
                            accessibilityRole="button"
                            style={state => [
                              styles.summaryActionBtn,
                              state.pressed && styles.pressedSoft,
                              Platform.OS === 'web' && (state as { focused?: boolean }).focused
                                ? styles.webFocusRing
                                : null,
                            ]}>
                            <Label style={styles.summaryActionText}>Open in CV Studio</Label>
                          </Pressable>
                        ) : null}
                      </View>
                    </View>
                  ) : (
                    <View style={styles.insetCard}>
                      <Body style={styles.mutedBody}>
                        Snapshot details are unavailable right now.
                      </Body>
                    </View>
                  )}
                </View>
              ) : (
                <View style={styles.sectionBlock}>
                  <Label style={styles.sectionLabel}>APPLIED CV</Label>
                  <View style={styles.insetCard}>
                    <Body style={styles.mutedBody}>
                      No frozen CV snapshot was captured when this role moved past shortlist.
                    </Body>
                    <Pressable
                      onPress={() => {
                        onClose();
                        if (currentItem.cvDocumentId) {
                          router.push(
                            `/cv?cvId=${encodeURIComponent(currentItem.cvDocumentId)}&view=preview` as any,
                          );
                        } else {
                          router.push('/cv' as any);
                        }
                      }}
                      accessibilityRole="button"
                      style={state => [
                        styles.secondaryOutlineBtn,
                        styles.selfStart,
                        state.pressed && styles.pressedSoft,
                        Platform.OS === 'web' && (state as { focused?: boolean }).focused
                          ? styles.webFocusRing
                          : null,
                      ]}>
                      <Label style={styles.secondaryOutlineText}>
                        {currentItem.cvDocumentId ? 'Open Linked CV' : 'Open CV Studio'}
                      </Label>
                    </Pressable>
                  </View>
                </View>
              )
            ) : activeTab === 'progress' ? (
              <>
                <Pressable
                  onPress={handleAskHunter}
                  style={state => [
                    styles.askHunterButton,
                    state.pressed && styles.pressedSoft,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Ask Hunter AI about ${currentItem.job.title} at ${currentItem.job.company}`}>
                  <Bot size={15} color="#121212" />
                  <Label style={styles.askHunterText}>ASK HUNTER ABOUT THIS ROLE</Label>
                </Pressable>

                {/* Stage Selector Grid */}
                <View style={styles.sectionBlock}>
                  <Label style={styles.sectionLabel}>PROGRESSION STAGE</Label>
                  <View style={styles.stageOptionsGrid}>
                    {STAGES.map(s => {
                      const isSelected = selectedStage === s.id;
                      return (
                        <Pressable
                          key={s.id}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            setSelectedStage(s.id);
                          }}
                          style={state => [
                            styles.stagePill,
                            isSelected ? styles.stagePillActive : styles.stagePillInactive,
                            state.pressed && styles.pressedSoft,
                            Platform.OS === 'web' && (state as { focused?: boolean }).focused
                              ? styles.webFocusRing
                              : null,
                          ]}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: isSelected }}
                          accessibilityLabel={`Select stage ${s.label}`}>
                          <View style={styles.stagePillLeft}>
                            {isSelected ? (
                              <Check size={14} color="#121212" strokeWidth={2.5} />
                            ) : null}
                            <Body
                              style={[
                                styles.stageLabelText,
                                isSelected && styles.stageLabelActive,
                              ]}>
                              {s.label}
                            </Body>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Notes History & New Note Input */}
                <View style={styles.sectionBlock}>
                  <Label style={styles.sectionLabel}>NOTES & MILESTONES</Label>
                  {currentItem.notes.length > 0 ? (
                    <View style={styles.notesHistory}>
                      {currentItem.notes.map((n, idx) => (
                        <View key={`${idx}-${n.slice(0, 16)}`} style={styles.noteHistoryRow}>
                          <View style={styles.noteBullet} />
                          <Body style={styles.noteHistoryText}>{n}</Body>
                        </View>
                      ))}
                    </View>
                  ) : null}
                  <TextInput
                    value={noteText}
                    onChangeText={setNoteText}
                    placeholder="Add interview date or recruiter note..."
                    placeholderTextColor="#5A5D54"
                    style={styles.noteInput}
                    accessibilityLabel="Application note input"
                  />
                </View>

                {/* Collapsible Email Draft */}
                <View style={styles.draftContainer}>
                  <Pressable
                    onPress={() => setIsDraftExpanded(prev => !prev)}
                    style={state => [
                      styles.draftHeaderBtn,
                      state.pressed && styles.pressedSoft,
                      Platform.OS === 'web' && (state as { focused?: boolean }).focused
                        ? styles.webFocusRing
                        : null,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isDraftExpanded }}
                    accessibilityLabel="Toggle email draft">
                    <View style={styles.draftHeaderLeft}>
                      <Mail size={15} color="#121212" />
                      <Label style={styles.draftHeaderTitle}>EMAIL DRAFT</Label>
                      {hasDraft ? (
                        <Label style={styles.draftSavedBadge}>READY</Label>
                      ) : null}
                    </View>
                    {isDraftExpanded ? (
                      <ChevronUp size={16} color="#5A5D54" />
                    ) : (
                      <ChevronDown size={16} color="#5A5D54" />
                    )}
                  </Pressable>

                  {isDraftExpanded ? (
                    <View style={styles.draftBodyWrap}>
                      <TextInput
                        value={draftTo}
                        onChangeText={setDraftTo}
                        placeholder="To (optional, e.g. talent@company.com)"
                        placeholderTextColor="#5A5D54"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        style={styles.noteInput}
                        accessibilityLabel="Email draft recipient"
                      />
                      <TextInput
                        value={draftSubject}
                        onChangeText={setDraftSubject}
                        placeholder="Subject (e.g. Follow-up on Senior Engineer)"
                        placeholderTextColor="#5A5D54"
                        style={styles.noteInput}
                        accessibilityLabel="Email draft subject"
                      />
                      <TextInput
                        value={draftBody}
                        onChangeText={setDraftBody}
                        placeholder="Write or ask Hunter to draft your follow-up message..."
                        placeholderTextColor="#5A5D54"
                        multiline
                        style={styles.draftTextarea}
                        accessibilityLabel="Email draft body"
                      />
                      <View style={styles.draftActionsRow}>
                        <Pressable
                          onPress={() => {
                            void handleOpenGmail();
                          }}
                          disabled={!hasDraft}
                          style={state => [
                            styles.draftActionBtn,
                            styles.draftGmailBtn,
                            !hasDraft && styles.draftActionDisabled,
                            state.pressed && hasDraft && styles.pressedSoft,
                            Platform.OS === 'web' && (state as { focused?: boolean }).focused
                              ? styles.webFocusRing
                              : null,
                          ]}
                          accessibilityRole="button"
                          accessibilityState={{ disabled: !hasDraft }}
                          accessibilityLabel="Open email draft in Gmail">
                          <ExternalLink size={14} color={hasDraft ? '#121212' : '#5A5D54'} />
                          <Label
                            style={[
                              styles.draftActionText,
                              !hasDraft && styles.draftActionTextDisabled,
                            ]}>
                            OPEN IN GMAIL
                          </Label>
                        </Pressable>

                        <Pressable
                          onPress={() => {
                            void handleCopyDraft();
                          }}
                          disabled={!hasDraft}
                          style={state => [
                            styles.draftActionBtn,
                            styles.draftCopyBtn,
                            !hasDraft && styles.draftActionDisabled,
                            state.pressed && hasDraft && styles.pressedSoft,
                            Platform.OS === 'web' && (state as { focused?: boolean }).focused
                              ? styles.webFocusRing
                              : null,
                          ]}
                          accessibilityRole="button"
                          accessibilityState={{ disabled: !hasDraft }}
                          accessibilityLabel="Copy email draft">
                          {copiedDraft ? (
                            <Check size={14} color="#2F4F00" />
                          ) : (
                            <Copy size={14} color={hasDraft ? '#121212' : '#5A5D54'} />
                          )}
                          <Label
                            style={[
                              styles.draftActionText,
                              copiedDraft && styles.draftCopiedText,
                              !hasDraft && styles.draftActionTextDisabled,
                            ]}>
                            {copiedDraft ? 'COPIED' : 'COPY'}
                          </Label>
                        </Pressable>
                      </View>
                    </View>
                  ) : null}
                </View>
              </>
            ) : (
              /* Tab 3: Job Spec */
              <>
                <View style={styles.specMetaRow}>
                  <View style={styles.metaPillsWrap}>
                    <BadgeChip
                      label={currentItem.job.salary}
                      variant={hasDisclosedSalary ? 'lime' : 'neutral'}
                    />
                    {matchBadgeLabel ? (
                      <BadgeChip
                        label={matchBadgeLabel}
                        variant={
                          (currentItem.job.matchMeta?.score ?? 0) >= 75
                            ? 'lime'
                            : 'outline'
                        }
                      />
                    ) : null}
                    <BadgeChip label={currentItem.job.workplaceType} variant="neutral" />
                    <BadgeChip label={currentItem.job.employmentType} variant="outline" />
                  </View>

                  {currentItem.job.rawUrl ? (
                    <Pressable
                      onPress={() => {
                        void WebBrowser.openBrowserAsync(currentItem.job.rawUrl!);
                      }}
                      accessibilityRole="link"
                      accessibilityLabel="View original job listing"
                      style={state => [
                        styles.secondaryOutlineBtn,
                        styles.selfStart,
                        state.pressed && styles.pressedSoft,
                        Platform.OS === 'web' && (state as { focused?: boolean }).focused
                          ? styles.webFocusRing
                          : null,
                      ]}>
                      <ExternalLink size={14} color="#121212" />
                      <Label style={styles.secondaryOutlineText}>Original listing</Label>
                    </Pressable>
                  ) : null}
                </View>

                {currentItem.job.description?.trim() ? (
                  <View style={styles.sectionBlock}>
                    <Label style={styles.sectionLabel}>ABOUT THIS ROLE</Label>
                    <View style={styles.insetCard}>
                      <Body style={styles.descriptionText}>
                        {currentItem.job.description.trim()}
                      </Body>
                    </View>
                  </View>
                ) : null}

                {uniqueRequirements.length > 0 ? (
                  <View style={styles.sectionBlock}>
                    <Label style={styles.sectionLabel}>REQUIREMENTS</Label>
                    <View style={styles.insetCard}>
                      <View style={styles.requirementsList}>
                        {uniqueRequirements.map((req, idx) => (
                          <View
                            key={`${idx}-${req.slice(0, 24)}`}
                            style={styles.requirementRow}>
                            <View style={styles.requirementDot} />
                            <Body style={styles.requirementText}>{req}</Body>
                          </View>
                        ))}
                      </View>
                    </View>
                  </View>
                ) : null}

                {!currentItem.job.description?.trim() &&
                uniqueRequirements.length === 0 ? (
                  <View style={styles.insetCard}>
                    <Body style={styles.mutedBody}>
                      {currentItem.job.rawUrl
                        ? 'Full description and requirements were not provided by the source board. Use Original listing for the complete posting.'
                        : 'Full description and requirements were not provided by the source board.'}
                    </Body>
                  </View>
                ) : null}

                {interviewStages.length > 0 ? (
                  <View style={styles.sectionBlock}>
                    <View style={styles.stagesHeaderRow}>
                      <Label style={styles.sectionLabel}>INTERVIEW STAGES</Label>
                      <BadgeChip
                        label={
                          interviewStages.length === 1
                            ? '1 Stage'
                            : `${interviewStages.length} Stages`
                        }
                        variant="neutral"
                      />
                    </View>
                    <View style={styles.stagesList}>
                      {interviewStages.map(stage => (
                        <StageStepCard key={stage.stageNumber} stage={stage} />
                      ))}
                    </View>
                  </View>
                ) : null}
              </>
            )}
          </ScrollView>

          {/* Sticky Footer per Active Tab */}
          {activeTab === 'cv' && isPreApply ? (
            <View
              style={[
                styles.footerBar,
                { paddingBottom: Math.max(insets.bottom + 12, 16) },
              ]}>
              {applyError ? (
                <View style={styles.errorBox} accessibilityLiveRegion="polite">
                  <Body style={styles.errorText}>{applyError}</Body>
                </View>
              ) : null}
              <Pressable
                onPress={() => {
                  void handleConfirmApply();
                }}
                disabled={isApplying}
                accessibilityRole="button"
                accessibilityState={{ disabled: isApplying }}
                style={state => [
                  styles.primaryBtn,
                  isApplying && styles.disabledBtn,
                  state.pressed && !isApplying && styles.pressedSoft,
                  Platform.OS === 'web' && (state as { focused?: boolean }).focused
                    ? styles.webFocusRing
                    : null,
                ]}>
                {isApplying ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    {currentItem.job.rawUrl ? (
                      <ExternalLink size={15} color="#FFFFFF" />
                    ) : (
                      <Check size={15} color="#FFFFFF" strokeWidth={2.5} />
                    )}
                    <Label style={styles.primaryBtnText}>
                      {currentItem.job.rawUrl
                        ? 'Open Listing & Mark Applied'
                        : 'Mark as Applied'}
                    </Label>
                  </>
                )}
              </Pressable>

              {currentItem.job.rawUrl ? (
                <Pressable
                  onPress={() => {
                    void WebBrowser.openBrowserAsync(currentItem.job.rawUrl!);
                  }}
                  accessibilityRole="link"
                  style={state => [
                    styles.quietLinkBtn,
                    state.pressed && styles.pressedSoft,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
                  ]}>
                  <Text style={styles.quietLinkText}>
                    Open listing without marking applied
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ) : activeTab === 'progress' ? (
            <View
              style={[
                styles.footerBar,
                { paddingBottom: Math.max(insets.bottom + 12, 16) },
              ]}>
              {saveError ? (
                <View style={styles.errorBox} accessibilityLiveRegion="polite">
                  <Body style={styles.errorText}>{saveError}</Body>
                </View>
              ) : null}
              <Pressable
                onPress={() => {
                  void handleSaveProgress();
                }}
                disabled={isSaving}
                style={state => [
                  styles.primaryBtn,
                  isSaving && styles.disabledBtn,
                  state.pressed && !isSaving && styles.pressedSoft,
                  Platform.OS === 'web' && (state as { focused?: boolean }).focused
                    ? styles.webFocusRing
                    : null,
                ]}
                accessibilityRole="button"
                accessibilityState={{ disabled: isSaving }}
                accessibilityLabel="Save update">
                {isSaving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Label style={styles.primaryBtnText}>Save Update</Label>
                )}
              </Pressable>

              {onRemove ? (
                <Pressable
                  onPress={handleRemove}
                  style={state => [
                    styles.removeButton,
                    confirmingRemove && styles.removeButtonConfirming,
                    state.pressed && styles.removeButtonPressed,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={
                    confirmingRemove
                      ? 'Confirm removal from application tracker'
                      : 'Remove role from application tracker'
                  }>
                  <Trash2 size={14} color="#991B1B" />
                  <Label style={styles.removeButtonText}>
                    {confirmingRemove ? 'Tap Again to Remove' : 'Remove from Tracker'}
                  </Label>
                </Pressable>
              ) : null}
            </View>
          ) : activeTab === 'spec' && isPreApply ? (
            <View
              style={[
                styles.footerBar,
                { paddingBottom: Math.max(insets.bottom + 12, 16) },
              ]}>
              <Pressable
                onPress={() => setActiveTab('cv')}
                accessibilityRole="button"
                style={state => [
                  styles.primaryBtn,
                  state.pressed && styles.pressedSoft,
                  Platform.OS === 'web' && (state as { focused?: boolean }).focused
                    ? styles.webFocusRing
                    : null,
                ]}>
                <Label style={styles.primaryBtnText}>Go to CV & Apply</Label>
              </Pressable>
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </AdaptiveModal>
  );
}

const styles = StyleSheet.create({
  sheetSurfaceMobile: {
    height: '90%',
    maxHeight: '94%',
  },
  drawerSurfaceDesktop: {
    height: '100%',
  },
  sheetContainer: {
    flex: 1,
    minHeight: 0,
    width: '100%',
  },
  sheetContent: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#FFFFFF',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
  },
  headerTitleCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  roleTitle: {
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '800',
    color: '#121212',
  },
  companyMeta: {
    fontSize: 12,
    color: '#5A5D54',
  },
  stageBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.full,
    borderWidth: 1,
    flexShrink: 0,
  },
  stageBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  closeButton: {
    ...ControlPresets.iconCircle,
    width: 44,
    height: 44,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  tabTrack: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 3,
    borderRadius: Radius.full,
    backgroundColor: Colors.light.background,
    borderWidth: 1,
    borderColor: Colors.light.border,
    gap: 3,
  },
  tabItem: {
    flex: 1,
    minHeight: 40,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  tabItemActive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5A5D54',
  },
  tabTextActive: {
    color: '#121212',
    fontWeight: '800',
  },
  bodyScrollView: {
    flex: 1,
    minHeight: 0,
  },
  bodyScroll: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    gap: 16,
  },
  sectionBlock: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 10.5,
    letterSpacing: 0.7,
    color: '#5A5D54',
    fontWeight: '800',
  },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: Radius.md,
    backgroundColor: '#FAFBF7',
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  insetCard: {
    padding: 14,
    borderRadius: Radius.md,
    backgroundColor: '#FAFBF7',
    borderWidth: 1,
    borderColor: Colors.light.border,
    gap: 10,
  },
  mutedBody: {
    fontSize: 12.5,
    lineHeight: 18,
    color: '#5A5D54',
  },
  cvList: {
    gap: 8,
  },
  cvRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  cvRowActive: {
    backgroundColor: '#EFFCD3',
    borderColor: '#121212',
  },
  cvInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  cvTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#121212',
  },
  cvMeta: {
    fontSize: 11.5,
    color: '#5A5D54',
  },
  secondaryOutlineBtn: {
    ...ControlPresets.secondaryOutline,
    minHeight: 44,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  secondaryOutlineText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#121212',
  },
  selfStart: {
    alignSelf: 'flex-start',
  },
  topGapSmall: {
    marginTop: 6,
  },
  tailorSummaryCard: {
    backgroundColor: '#F5FBE7',
    borderWidth: 1,
    borderColor: '#98DA18',
    borderRadius: Radius.md,
    padding: 14,
    gap: 8,
  },
  snapshotCard: {
    backgroundColor: '#FAFBF7',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    borderRadius: Radius.md,
    padding: 14,
    gap: 8,
  },
  tailorSummaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  tailorSummaryTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#121212',
  },
  atsPill: {
    backgroundColor: '#EFFCD3',
    borderWidth: 1,
    borderColor: '#98DA18',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  atsPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#2F4F00',
    fontVariant: ['tabular-nums'],
  },
  tailorSummaryMeta: {
    fontSize: 12,
    color: '#2B2E26',
    lineHeight: 17,
  },
  tailorWarnMeta: {
    fontSize: 12,
    color: '#92400E',
    fontWeight: '600',
    lineHeight: 17,
  },
  summaryActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  summaryActionBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  summaryActionText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#121212',
  },
  sourceGroup: {
    gap: 6,
  },
  fieldHint: {
    fontSize: 12,
    color: '#5A5D54',
    fontWeight: '600',
  },
  sourceChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sourceChip: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  sourceChipActive: {
    backgroundColor: '#121212',
    borderColor: '#121212',
  },
  sourceChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#5A5D54',
  },
  sourceChipTextActive: {
    color: '#FFFFFF',
  },
  focusToggleBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
    backgroundColor: '#FAFBF7',
    borderWidth: 1,
    borderColor: Colors.light.border,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  focusToggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5A5D54',
  },
  tailorActionBtn: {
    minHeight: 46,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#2F4F00',
    backgroundColor: '#F5FBE7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  tailorActionText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#2F4F00',
  },
  billingCaption: {
    fontSize: 11.5,
    color: '#5A5D54',
    textAlign: 'center',
  },
  snapshotTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#121212',
    flex: 1,
  },
  snapshotMeta: {
    fontSize: 12.5,
    color: '#5A5D54',
    lineHeight: 18,
  },
  snapshotSkills: {
    fontSize: 12,
    color: '#2B2E26',
    lineHeight: 17,
  },
  askHunterButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: Radius.full,
    backgroundColor: '#EFF3E8',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    paddingHorizontal: 14,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  askHunterText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: '#121212',
  },
  stageOptionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  stagePill: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  stagePillActive: {
    ...ControlPresets.selectableActiveLime,
  },
  stagePillInactive: {
    ...ControlPresets.selectableDefault,
  },
  stagePillLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stageLabelText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5A5D54',
  },
  stageLabelActive: {
    color: '#121212',
    fontWeight: '800',
  },
  notesHistory: {
    padding: 12,
    borderRadius: Radius.md,
    backgroundColor: '#FAFBF7',
    borderWidth: 1,
    borderColor: Colors.light.border,
    gap: 6,
  },
  noteHistoryRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  noteBullet: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#5A5D54',
    marginTop: 7,
  },
  noteHistoryText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    color: '#2B2E26',
  },
  noteInput: {
    minHeight: 44,
    backgroundColor: '#F8F9F5',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    paddingHorizontal: 14,
    fontSize: 13,
    color: '#121212',
  },
  draftContainer: {
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    borderRadius: Radius.md,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  draftHeaderBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8F9F5',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  draftHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  draftHeaderTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#121212',
  },
  draftSavedBadge: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: '#2F4F00',
    backgroundColor: '#EFFCD3',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  draftBodyWrap: {
    padding: 12,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#EFF3E8',
  },
  draftTextarea: {
    minHeight: 96,
    maxHeight: 160,
    backgroundColor: '#F8F9F5',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13,
    color: '#121212',
    textAlignVertical: 'top',
  },
  draftActionsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 2,
  },
  draftActionBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  draftGmailBtn: {
    backgroundColor: '#B8F23E',
    borderColor: '#98DA18',
  },
  draftCopyBtn: {
    backgroundColor: '#FFFFFF',
  },
  draftActionDisabled: {
    backgroundColor: '#F4F6F0',
    borderColor: Colors.light.border,
    ...(Platform.OS === 'web' ? ({ cursor: 'not-allowed' } as any) : null),
  },
  draftActionText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: '#121212',
  },
  draftCopiedText: {
    color: '#2F4F00',
  },
  draftActionTextDisabled: {
    color: '#5A5D54',
  },
  specMetaRow: {
    gap: 10,
  },
  metaPillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  descriptionText: {
    fontSize: 13.5,
    lineHeight: 21,
    color: '#2B2E26',
  },
  requirementsList: {
    gap: 8,
  },
  requirementRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  requirementDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#2E6F00',
    marginTop: 7,
  },
  requirementText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: '#2B2E26',
  },
  stagesHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stagesList: {
    gap: 10,
  },
  footerBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.light.border,
    backgroundColor: '#FFFFFF',
    gap: 8,
  },
  primaryBtn: {
    minHeight: 48,
    borderRadius: Radius.full,
    backgroundColor: Colors.light.darkAnchor,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  primaryBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.4,
    color: '#FFFFFF',
  },
  quietLinkBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.full,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  quietLinkText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5A5D54',
  },
  removeButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'transparent',
    borderRadius: Radius.full,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  removeButtonPressed: {
    backgroundColor: '#FEE2E2',
  },
  removeButtonConfirming: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  removeButtonText: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.3,
    color: '#991B1B',
  },
  errorBox: {
    backgroundColor: '#FEE2E2',
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  errorText: {
    fontSize: 12,
    color: '#991B1B',
  },
  disabledBtn: {
    opacity: 0.6,
    ...(Platform.OS === 'web' ? ({ cursor: 'not-allowed' } as any) : null),
  },
  pressedSoft: {
    opacity: 0.78,
  },
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 2,
  } as any,
});
