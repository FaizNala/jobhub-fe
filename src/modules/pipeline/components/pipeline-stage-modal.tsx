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
  RefreshCw,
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
import { useVacancyDetailsRefresh } from '@/modules/vacancies/use-vacancy-details-refresh';
import { copyEmailDraft, openDraftInGmail } from '../email-draft.actions';
import { hasEmailDraftContent } from '../email-draft.utils';
import { useGeneratePipelineDraft } from '../pipeline.hooks';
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

function formatAtsBadgeLabel(before?: number, after?: number): string | null {
  if (typeof after !== 'number') return null;
  if (typeof before === 'number' && before !== after) {
    return `ATS ${before}% -> ${after}%`;
  }
  return `ATS ${after}%`;
}

export function PipelineStageModal(props: PipelineStageModalProps) {
  if (!props.visible || !props.item) return null;
  // Key on stable item.id so background refetches never wipe unsaved note or draft edits.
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

  const [focusVisibleId, setFocusVisibleId] = useState<string | null>(null);
  const focusHandlers = (id: string) =>
    Platform.OS === 'web'
      ? {
          onFocus: (event: any) => {
            const target = event?.target as { matches?: (selector: string) => boolean } | null;
            setFocusVisibleId(target?.matches?.(':focus-visible') ? id : null);
          },
          onBlur: () => {
            setFocusVisibleId(prev => (prev === id ? null : prev));
          },
        }
      : {};
  const webFocusStyle = (id: string) =>
    Platform.OS === 'web'
      ? [
          styles.webNoDefaultOutline,
          focusVisibleId === id ? styles.webFocusRing : null,
        ]
      : null;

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
    visible && (!currentItem.appliedCvSnapshotId || Boolean(currentItem.cvDocumentId)),
  );
  const tailorCv = useTailorCv();
  const generateDraft = useGeneratePipelineDraft();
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
  const [tailorOutcome, setTailorOutcome] = useState<TailorCvOutcome | null>(null);
  const [tailorError, setTailorError] = useState<string | null>(null);
  const [isInsufficientCredits, setIsInsufficientCredits] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [previewingDocId, setPreviewingDocId] = useState<string | null>(null);
  const [isPreviewingSnapshot, setIsPreviewingSnapshot] = useState(false);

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
  const [draftGenError, setDraftGenError] = useState<string | null>(null);
  const [isDraftInsufficientCredits, setIsDraftInsufficientCredits] = useState(false);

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

  const { job: refreshedSpecJob, isLoadingDetails: isLoadingSpecDetails } =
    useVacancyDetailsRefresh(
      currentItem.job,
      Boolean(visible && activeTab === 'spec'),
    );
  const specJob = refreshedSpecJob ?? currentItem.job;

  const normalizedDescription = (specJob.description ?? '')
    .toLowerCase()
    .replace(/^[\s•\-*]+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();

  const uniqueRequirements = (specJob.requirements ?? []).filter(req => {
    const cleanReq = req
      .toLowerCase()
      .replace(/^[\s•\-*]+/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleanReq) return false;
    return !normalizedDescription || !normalizedDescription.includes(cleanReq);
  });

  const interviewStages = currentItem.job.interviewStages ?? [];
  const hasDisclosedSalary = /\d/.test(specJob.salary);
  const matchBadgeLabel =
    typeof specJob.matchMeta?.score === 'number' &&
    specJob.matchMeta.score > 0
      ? specJob.matchMeta.matchedCvTitle &&
        !specJob.matchMeta.isFallback
        ? `${specJob.matchMeta.score}% · ${specJob.matchMeta.matchedCvTitle}`
        : `${specJob.matchMeta.score}% match`
      : null;

  const handleTailorInline = async () => {
    const sourceForRefresh = existingTailored?.sourceCvId
      ? baseCvs.find(d => d.id === existingTailored.sourceCvId) ?? effectiveSourceCv
      : effectiveSourceCv;
    if (!sourceForRefresh || tailorCv.isPending) return;
    setTailorError(null);
    setApplyError(null);
    setIsInsufficientCredits(false);
    try {
      const outcome = await tailorCv.mutateAsync({
        vacancyId: currentItem.job.id,
        sourceCvId: sourceForRefresh.id,
      });
      setTailorOutcome(outcome);
      setSelectedCvId(outcome.cvDocument.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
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
    if (previewingDocId) return;
    const targetDoc =
      (docId ? eligibleCvs.find(d => d.id === docId) : null) ??
      tailorOutcome?.cvDocument ??
      selectedDoc;
    if (!targetDoc) return;
    Haptics.selectionAsync().catch(() => {});
    setPreviewingDocId(targetDoc.id);
    try {
      if (profile) {
        const ok =
          Platform.OS === 'web'
            ? await exportResumePdf(profile, targetDoc, targetDoc.templateId)
            : await shareResumePdf(profile, targetDoc, targetDoc.templateId);
        if (ok) return;
      }
      onClose();
      router.push(`/cv?cvId=${encodeURIComponent(targetDoc.id)}&view=preview` as any);
    } finally {
      setPreviewingDocId(null);
    }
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
      const cvChanged =
        isPreApply && effectiveCvId && effectiveCvId !== (currentItem.cvDocumentId ?? '');
      const cvParam = cvChanged ? effectiveCvId : undefined;
      if (onSaveProgress) {
        await onSaveProgress(
          currentItem.id,
          currentItem.stage,
          selectedStage,
          trimmedNote || undefined,
          draftUpdate,
          cvParam,
        );
      } else {
        if (selectedStage !== currentItem.stage || cvParam) {
          await onUpdateStage(currentItem.id, selectedStage, cvParam);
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
    const activeCvForHunter = isPreApply
      ? selectedDoc
      : (documents.find(d => d.id === currentItem.cvDocumentId) ?? null);
    useHunterLaunchStore.getState().queueLaunch({
      title: contextLabel,
      focus: activeCvForHunter
        ? {
            kind: 'dual',
            pipelineItemId: currentItem.id,
            vacancyId: currentItem.job.id,
            roleLabel: contextLabel,
            label: contextLabel,
            cvDocumentId: activeCvForHunter.id,
            cvLabel:
              activeCvForHunter.title || activeCvForHunter.targetRole || 'CV',
          }
        : {
            kind: 'pipeline',
            pipelineItemId: currentItem.id,
            vacancyId: currentItem.job.id,
            roleLabel: contextLabel,
            label: contextLabel,
          },
    });
    onClose();
    router.push('/agent' as any);
  };

  const handleGenerateDraft = async () => {
    if (generateDraft.isPending) return;
    setDraftGenError(null);
    setIsDraftInsufficientCredits(false);
    const cvId = (isPreApply ? effectiveCvId : currentItem.cvDocumentId) || undefined;
    try {
      const outcome = await generateDraft.mutateAsync({
        id: currentItem.id,
        dto: { cvDocumentId: cvId },
      });
      const generated = outcome.item.emailDraft;
      if (generated) {
        if (generated.to && !draftTo.trim()) {
          setDraftTo(generated.to);
        }
        setDraftSubject(generated.subject ?? '');
        setDraftBody(generated.body ?? '');
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      setIsDraftInsufficientCredits(err instanceof ApiRequestError && err.status === 402);
      setDraftGenError(extractApiErrorMessage(err, 'Could not generate email draft right now.'));
    }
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

  const headerMeta = [currentItem.job.company, currentItem.job.location]
    .filter(Boolean)
    .join(' · ');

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
                {headerMeta}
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
              {...focusHandlers('close-ws')}
              style={state => [
                styles.closeButton,
                state.pressed && styles.pressedSoft,
                webFocusStyle('close-ws'),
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
              const focusId = `tab-${tab.id}`;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setActiveTab(tab.id);
                  }}
                  {...focusHandlers(focusId)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  style={state => [
                    styles.tabItem,
                    selected && styles.tabItemActive,
                    state.pressed && !selected && styles.pressedSoft,
                    webFocusStyle(focusId),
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
                  {/* Unified Eligible CV Cards */}
                  <View style={styles.sectionBlock}>
                    <View style={styles.sectionHeaderRow}>
                      <Label style={styles.sectionLabel}>CV FOR THIS APPLICATION</Label>
                      <Pressable
                        onPress={handleAskHunter}
                        {...focusHandlers('cv-ask-hunter')}
                        accessibilityRole="button"
                        accessibilityLabel={`Ask Hunter AI about ${currentItem.job.title} at ${currentItem.job.company}`}
                        style={state => [
                          styles.inlineHunterBtn,
                          state.pressed && styles.pressedSoft,
                          webFocusStyle('cv-ask-hunter'),
                        ]}>
                        <Bot size={14} color="#121212" />
                        <Label style={styles.inlineHunterText}>Ask Hunter</Label>
                      </Pressable>
                    </View>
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
                          {...focusHandlers('empty-cv-studio')}
                          accessibilityRole="button"
                          style={state => [
                            styles.compactActionBtn,
                            styles.selfStart,
                            state.pressed && styles.pressedSoft,
                            webFocusStyle('empty-cv-studio'),
                          ]}>
                          <Label style={styles.compactActionText}>Open CV Studio</Label>
                        </Pressable>
                      </View>
                    ) : (
                      <View style={styles.cvList}>
                        {eligibleCvs.map(doc => {
                          const active = doc.id === effectiveCvId;
                          const isJobTailored =
                            doc.kind === 'tailored' &&
                            doc.targetVacancyId === currentItem.job.id;
                          const matchedOutcome =
                            isJobTailored &&
                            tailorOutcome?.cvDocument.id === doc.id
                              ? tailorOutcome
                              : null;
                          const beforeScore = isJobTailored
                            ? (matchedOutcome?.atsBefore.score ??
                              doc.lastTailorReport?.atsBeforeScore)
                            : undefined;
                          const afterScore = isJobTailored
                            ? (matchedOutcome?.atsAfter.score ??
                              doc.lastTailorReport?.atsAfterScore)
                            : undefined;
                          const atsBadge = formatAtsBadgeLabel(beforeScore, afterScore);
                          const rationale = isJobTailored
                            ? (matchedOutcome?.report.rationale ??
                              doc.lastTailorReport?.rationale)
                            : undefined;
                          const missingSkills = isJobTailored
                            ? (matchedOutcome?.report.suggestedSkillsToConfirm ??
                              doc.lastTailorReport?.suggestedSkillsToConfirm ??
                              [])
                            : [];
                          const unverifiedClaims = isJobTailored
                            ? matchedOutcome && !matchedOutcome.report.verified
                              ? (matchedOutcome.report.unverifiedClaims ?? [])
                              : doc.lastTailorReport && !doc.lastTailorReport.verified
                                ? (doc.lastTailorReport.unverifiedClaims ?? [])
                                : []
                            : [];

                          const subtitle = isJobTailored
                            ? !active && atsBadge
                              ? `Tailored for this role · ${atsBadge}`
                              : 'Tailored for this role'
                            : doc.isPrimary
                              ? 'Primary Role CV'
                              : doc.targetRole || 'Role CV';
                          const rowFocusId = `cv-row-${doc.id}`;

                          return (
                            <View
                              key={doc.id}
                              style={[
                                styles.cvCard,
                                active && styles.cvCardActive,
                              ]}>
                              <Pressable
                                onPress={() => setSelectedCvId(doc.id)}
                                {...focusHandlers(rowFocusId)}
                                accessibilityRole="radio"
                                accessibilityState={{ checked: active }}
                                style={state => [
                                  styles.cvCardHeader,
                                  state.pressed && styles.pressedSoft,
                                  webFocusStyle(rowFocusId),
                                ]}>
                                <View style={styles.cvInfo}>
                                  <Body numberOfLines={1} style={styles.cvTitle}>
                                    {doc.title || doc.targetRole || 'Untitled CV'}
                                  </Body>
                                  <Body numberOfLines={1} style={styles.cvMeta}>
                                    {subtitle}
                                  </Body>
                                </View>

                                {active && isJobTailored && atsBadge ? (
                                  <View style={styles.atsPill}>
                                    <Label style={styles.atsPillText}>{atsBadge}</Label>
                                  </View>
                                ) : null}

                                {active ? (
                                  <Check size={16} color="#121212" strokeWidth={2.6} />
                                ) : null}
                              </Pressable>

                              {active ? (
                                <View style={styles.cvCardBody}>
                                  {isJobTailored && rationale ? (
                                    <Body style={styles.tailorDetailText}>
                                      {rationale}
                                    </Body>
                                  ) : null}

                                  {isJobTailored && missingSkills.length > 0 ? (
                                    <Body style={styles.tailorDetailMeta}>
                                      {`Missing JD skills to confirm: ${missingSkills.join(', ')}`}
                                    </Body>
                                  ) : null}

                                  {isJobTailored && unverifiedClaims.length > 0 ? (
                                    <Body style={styles.tailorWarnMeta}>
                                      {`Review numeric claims: ${unverifiedClaims.join(', ')}`}
                                    </Body>
                                  ) : null}

                                  <View style={styles.cardActionsRow}>
                                    <Pressable
                                      onPress={() => {
                                        void handlePreviewDoc(doc.id);
                                      }}
                                      disabled={previewingDocId === doc.id}
                                      {...focusHandlers(`cv-preview-${doc.id}`)}
                                      accessibilityRole="button"
                                      accessibilityState={{ disabled: previewingDocId === doc.id }}
                                      style={state => [
                                        styles.compactActionBtn,
                                        styles.compactActionBtnRow,
                                        previewingDocId === doc.id && styles.disabledBtn,
                                        state.pressed && previewingDocId !== doc.id && styles.pressedSoft,
                                        webFocusStyle(`cv-preview-${doc.id}`),
                                      ]}>
                                      {previewingDocId === doc.id ? (
                                        <>
                                          <ActivityIndicator size="small" color="#121212" />
                                          <Label style={styles.compactActionText}>
                                            Preparing PDF...
                                          </Label>
                                        </>
                                      ) : (
                                        <Label style={styles.compactActionText}>
                                          {Platform.OS === 'web'
                                            ? 'Preview / Print PDF'
                                            : 'Share PDF'}
                                        </Label>
                                      )}
                                    </Pressable>

                                    <Pressable
                                      onPress={() => handleOpenInCvStudio(doc.id)}
                                      {...focusHandlers(`cv-edit-${doc.id}`)}
                                      accessibilityRole="button"
                                      style={state => [
                                        styles.compactActionBtn,
                                        state.pressed && styles.pressedSoft,
                                        webFocusStyle(`cv-edit-${doc.id}`),
                                      ]}>
                                      <Label style={styles.compactActionText}>
                                        Edit in CV Studio
                                      </Label>
                                    </Pressable>

                                    {isJobTailored && baseCvs.length > 0 ? (
                                      <Pressable
                                        onPress={() => {
                                          void handleTailorInline();
                                        }}
                                        disabled={tailorCv.isPending}
                                        {...focusHandlers(`cv-refresh-${doc.id}`)}
                                        accessibilityRole="button"
                                        accessibilityState={{ disabled: tailorCv.isPending }}
                                        style={state => [
                                          styles.compactRefreshBtn,
                                          tailorCv.isPending && styles.disabledBtn,
                                          state.pressed && !tailorCv.isPending && styles.pressedSoft,
                                          webFocusStyle(`cv-refresh-${doc.id}`),
                                        ]}>
                                        {tailorCv.isPending ? (
                                          <ActivityIndicator size="small" color="#2F4F00" />
                                        ) : (
                                          <RefreshCw size={13} color="#2F4F00" strokeWidth={2.3} />
                                        )}
                                        <Label style={styles.compactRefreshText}>
                                          {tailorCv.isPending ? 'Refreshing...' : 'Refresh'}
                                        </Label>
                                      </Pressable>
                                    ) : null}
                                  </View>
                                </View>
                              ) : null}
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </View>

                  {tailorError ? (
                    <View style={styles.errorBox} accessibilityLiveRegion="polite">
                      <Body style={styles.errorText}>{tailorError}</Body>
                      {isInsufficientCredits ? (
                        <Pressable
                          onPress={() => {
                            onClose();
                            router.push('/billing' as any);
                          }}
                          {...focusHandlers('topup-billing')}
                          accessibilityRole="button"
                          style={state => [
                            styles.compactActionBtn,
                            styles.selfStart,
                            styles.topGapSmall,
                            state.pressed && styles.pressedSoft,
                            webFocusStyle('topup-billing'),
                          ]}>
                          <Label style={styles.compactActionText}>Top up in Billing</Label>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}

                  {/* First-time Tailor CTA when no tailored CV exists yet */}
                  {!existingTailored && baseCvs.length > 0 ? (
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
                              const chipFocusId = `src-cv-${cv.id}`;
                              return (
                                <Pressable
                                  key={cv.id}
                                  onPress={() => setSourceCvId(cv.id)}
                                  {...focusHandlers(chipFocusId)}
                                  accessibilityRole="radio"
                                  accessibilityState={{ checked: active }}
                                  style={state => [
                                    styles.sourceChip,
                                    active && styles.sourceChipActive,
                                    state.pressed && styles.pressedSoft,
                                    webFocusStyle(chipFocusId),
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
                        onPress={() => {
                          void handleTailorInline();
                        }}
                        disabled={tailorCv.isPending}
                        {...focusHandlers('tailor-primary')}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: tailorCv.isPending }}
                        style={state => [
                          styles.tailorActionBtn,
                          tailorCv.isPending && styles.disabledBtn,
                          state.pressed && !tailorCv.isPending && styles.pressedSoft,
                          webFocusStyle('tailor-primary'),
                        ]}>
                        {tailorCv.isPending ? (
                          <ActivityIndicator size="small" color="#2F4F00" />
                        ) : (
                          <FileText size={15} color="#2F4F00" strokeWidth={2.2} />
                        )}
                        <Label style={styles.tailorActionText}>
                          {tailorCv.isPending ? 'Tailoring CV...' : 'Tailor CV for this Role'}
                        </Label>
                      </Pressable>

                      <Body style={styles.billingCaption}>
                        Uses AI credits based on actual usage (min 25 cr).
                      </Body>
                    </View>
                  ) : existingTailored && baseCvs.length > 0 ? (
                    <Body style={styles.billingCaptionLeft}>
                      Refreshing a tailored CV uses AI credits (min 25 cr).
                    </Body>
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
                      <View style={styles.snapshotTop}>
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

                      <View style={styles.cardActionsRow}>
                        <Pressable
                          onPress={async () => {
                            if (isPreviewingSnapshot) return;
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
                            setIsPreviewingSnapshot(true);
                            try {
                              if (Platform.OS === 'web') {
                                await exportResumePdf(snapProfile, null, snap.templateId);
                              } else {
                                await shareResumePdf(snapProfile, null, snap.templateId);
                              }
                            } finally {
                              setIsPreviewingSnapshot(false);
                            }
                          }}
                          disabled={isPreviewingSnapshot}
                          {...focusHandlers('snap-pdf')}
                          accessibilityRole="button"
                          accessibilityState={{ disabled: isPreviewingSnapshot }}
                          style={state => [
                            styles.compactActionBtn,
                            styles.compactActionBtnRow,
                            isPreviewingSnapshot && styles.disabledBtn,
                            state.pressed && !isPreviewingSnapshot && styles.pressedSoft,
                            webFocusStyle('snap-pdf'),
                          ]}>
                          {isPreviewingSnapshot ? (
                            <>
                              <ActivityIndicator size="small" color="#121212" />
                              <Label style={styles.compactActionText}>
                                Preparing PDF...
                              </Label>
                            </>
                          ) : (
                            <Label style={styles.compactActionText}>
                              {Platform.OS === 'web' ? 'Print / Save PDF' : 'Share PDF'}
                            </Label>
                          )}
                        </Pressable>

                        {currentItem.cvDocumentId ? (
                          <Pressable
                            onPress={() => handleOpenInCvStudio(currentItem.cvDocumentId!)}
                            {...focusHandlers('snap-open-cv')}
                            accessibilityRole="button"
                            style={state => [
                              styles.compactActionBtn,
                              state.pressed && styles.pressedSoft,
                              webFocusStyle('snap-open-cv'),
                            ]}>
                            <Label style={styles.compactActionText}>Open in CV Studio</Label>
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
                      {...focusHandlers('open-linked-cv')}
                      accessibilityRole="button"
                      style={state => [
                        styles.compactActionBtn,
                        styles.selfStart,
                        state.pressed && styles.pressedSoft,
                        webFocusStyle('open-linked-cv'),
                      ]}>
                      <Label style={styles.compactActionText}>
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
                  {...focusHandlers('ask-hunter')}
                  style={state => [
                    styles.askHunterButton,
                    state.pressed && styles.pressedSoft,
                    webFocusStyle('ask-hunter'),
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Ask Hunter AI about ${currentItem.job.title} at ${currentItem.job.company}`}>
                  <Bot size={15} color="#121212" />
                  <Label style={styles.askHunterText}>Ask Hunter about this role</Label>
                </Pressable>

                {/* Stage Selector Grid */}
                <View style={styles.sectionBlock}>
                  <Label style={styles.sectionLabel}>PROGRESSION STAGE</Label>
                  <View style={styles.stageOptionsGrid}>
                    {STAGES.map(s => {
                      const isSelected = selectedStage === s.id;
                      const stageFocusId = `stage-${s.id}`;
                      return (
                        <Pressable
                          key={s.id}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            setSelectedStage(s.id);
                          }}
                          {...focusHandlers(stageFocusId)}
                          style={state => [
                            styles.stagePill,
                            isSelected ? styles.stagePillActive : styles.stagePillInactive,
                            state.pressed && styles.pressedSoft,
                            webFocusStyle(stageFocusId),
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
                    {...focusHandlers('toggle-draft')}
                    style={state => [
                      styles.draftHeaderBtn,
                      state.pressed && styles.pressedSoft,
                      webFocusStyle('toggle-draft'),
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
                      {draftGenError ? (
                        <View style={styles.errorBox} accessibilityLiveRegion="polite">
                          <Body style={styles.errorText}>{draftGenError}</Body>
                          {isDraftInsufficientCredits ? (
                            <Pressable
                              onPress={() => {
                                onClose();
                                router.push('/billing' as any);
                              }}
                              {...focusHandlers('draft-topup-billing')}
                              accessibilityRole="button"
                              style={state => [
                                styles.compactActionBtn,
                                styles.selfStart,
                                styles.topGapSmall,
                                state.pressed && styles.pressedSoft,
                                webFocusStyle('draft-topup-billing'),
                              ]}>
                              <Label style={styles.compactActionText}>Top up in Billing</Label>
                            </Pressable>
                          ) : null}
                        </View>
                      ) : null}

                      {hasDraft ? (
                        <>
                          <View style={styles.cardActionsRow}>
                            <Pressable
                              onPress={() => {
                                void handleOpenGmail();
                              }}
                              {...focusHandlers('open-gmail')}
                              style={state => [
                                styles.draftGmailPill,
                                state.pressed && styles.pressedSoft,
                                webFocusStyle('open-gmail'),
                              ]}
                              accessibilityRole="button"
                              accessibilityLabel="Open email draft in Gmail">
                              <ExternalLink size={14} color="#121212" />
                              <Label style={styles.draftActionText}>Open in Gmail</Label>
                            </Pressable>

                            <Pressable
                              onPress={() => {
                                void handleCopyDraft();
                              }}
                              {...focusHandlers('copy-draft')}
                              style={state => [
                                styles.compactActionBtn,
                                styles.compactActionBtnRow,
                                state.pressed && styles.pressedSoft,
                                webFocusStyle('copy-draft'),
                              ]}
                              accessibilityRole="button"
                              accessibilityLabel="Copy email draft">
                              {copiedDraft ? (
                                <Check size={14} color="#2F4F00" />
                              ) : (
                                <Copy size={14} color="#121212" />
                              )}
                              <Label
                                style={[
                                  styles.draftActionText,
                                  copiedDraft && styles.draftCopiedText,
                                ]}>
                                {copiedDraft ? 'Copied' : 'Copy'}
                              </Label>
                            </Pressable>

                            <Pressable
                              onPress={() => {
                                void handleGenerateDraft();
                              }}
                              disabled={generateDraft.isPending}
                              {...focusHandlers('regen-draft')}
                              style={state => [
                                styles.compactRefreshBtn,
                                generateDraft.isPending && styles.disabledBtn,
                                state.pressed && !generateDraft.isPending && styles.pressedSoft,
                                webFocusStyle('regen-draft'),
                              ]}
                              accessibilityRole="button"
                              accessibilityState={{ disabled: generateDraft.isPending }}
                              accessibilityLabel="Regenerate email draft">
                              {generateDraft.isPending ? (
                                <ActivityIndicator size="small" color="#2F4F00" />
                              ) : (
                                <RefreshCw size={13} color="#2F4F00" strokeWidth={2.3} />
                              )}
                              <Label style={styles.compactRefreshText}>
                                {generateDraft.isPending ? 'Generating...' : 'Regenerate'}
                              </Label>
                            </Pressable>
                          </View>
                          <Body style={styles.billingCaptionLeft}>
                            Regenerating uses AI credits (min 5 cr).
                          </Body>
                        </>
                      ) : (
                        <>
                          <Pressable
                            onPress={() => {
                              void handleGenerateDraft();
                            }}
                            disabled={generateDraft.isPending}
                            {...focusHandlers('gen-draft')}
                            style={state => [
                              styles.tailorActionBtn,
                              generateDraft.isPending && styles.disabledBtn,
                              state.pressed && !generateDraft.isPending && styles.pressedSoft,
                              webFocusStyle('gen-draft'),
                            ]}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: generateDraft.isPending }}
                            accessibilityLabel="Generate email draft">
                            {generateDraft.isPending ? (
                              <ActivityIndicator size="small" color="#2F4F00" />
                            ) : (
                              <Mail size={15} color="#2F4F00" strokeWidth={2.2} />
                            )}
                            <Label style={styles.tailorActionText}>
                              {generateDraft.isPending
                                ? 'Generating draft...'
                                : 'Generate Draft'}
                            </Label>
                          </Pressable>
                          <Body style={styles.billingCaption}>
                            Uses your selected CV and stage (min 5 cr).
                          </Body>
                        </>
                      )}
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
                      label={specJob.salary}
                      variant={hasDisclosedSalary ? 'lime' : 'neutral'}
                    />
                    {matchBadgeLabel ? (
                      <BadgeChip
                        label={matchBadgeLabel}
                        variant={
                          (specJob.matchMeta?.score ?? 0) >= 75
                            ? 'lime'
                            : 'outline'
                        }
                      />
                    ) : null}
                    <BadgeChip label={specJob.workplaceType} variant="neutral" />
                    <BadgeChip label={specJob.employmentType} variant="outline" />
                  </View>

                  {specJob.rawUrl ? (
                    <Pressable
                      onPress={() => {
                        void WebBrowser.openBrowserAsync(specJob.rawUrl!);
                      }}
                      {...focusHandlers('spec-original')}
                      accessibilityRole="link"
                      accessibilityLabel="View original job listing"
                      style={state => [
                        styles.secondaryOutlineBtn,
                        styles.selfStart,
                        state.pressed && styles.pressedSoft,
                        webFocusStyle('spec-original'),
                      ]}>
                      <ExternalLink size={14} color="#121212" />
                      <Label style={styles.secondaryOutlineText}>Original listing</Label>
                    </Pressable>
                  ) : null}
                </View>

                {specJob.description?.trim() ? (
                  <View style={styles.sectionBlock}>
                    <Label style={styles.sectionLabel}>ABOUT THIS ROLE</Label>
                    <View style={styles.insetCard}>
                      <Body style={styles.descriptionText}>
                        {specJob.description.trim()}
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

                {!specJob.description?.trim() &&
                uniqueRequirements.length === 0 ? (
                  <View style={styles.insetCard}>
                    {isLoadingSpecDetails ? (
                      <Body style={styles.mutedBody}>Loading full job details...</Body>
                    ) : (
                      <Body style={styles.mutedBody}>
                        {specJob.rawUrl
                          ? 'Full description and requirements were not provided by the source board. Use Original listing for the complete posting.'
                          : 'Full description and requirements were not provided by the source board.'}
                      </Body>
                    )}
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
                {...focusHandlers('confirm-apply')}
                accessibilityRole="button"
                accessibilityState={{ disabled: isApplying }}
                style={state => [
                  styles.primaryBtn,
                  isApplying && styles.disabledBtn,
                  state.pressed && !isApplying && styles.pressedSoft,
                  webFocusStyle('confirm-apply'),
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
                  {...focusHandlers('view-only')}
                  accessibilityRole="link"
                  style={state => [
                    styles.quietLinkBtn,
                    state.pressed && styles.pressedSoft,
                    webFocusStyle('view-only'),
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
                {...focusHandlers('save-progress')}
                style={state => [
                  styles.primaryBtn,
                  isSaving && styles.disabledBtn,
                  state.pressed && !isSaving && styles.pressedSoft,
                  webFocusStyle('save-progress'),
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
                  {...focusHandlers('remove-item')}
                  style={state => [
                    styles.removeButton,
                    confirmingRemove && styles.removeButtonConfirming,
                    state.pressed && styles.removeButtonPressed,
                    webFocusStyle('remove-item'),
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
                {...focusHandlers('goto-cv-apply')}
                accessibilityRole="button"
                style={state => [
                  styles.primaryBtn,
                  state.pressed && styles.pressedSoft,
                  webFocusStyle('goto-cv-apply'),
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
    minHeight: 44,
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
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  inlineHunterBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: Radius.full,
    backgroundColor: '#EFF3E8',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  inlineHunterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#121212',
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
  cvCard: {
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  cvCardActive: {
    backgroundColor: '#F5FBE7',
    borderColor: '#121212',
  },
  cvCardHeader: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  cvCardBody: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 14,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(18, 18, 18, 0.08)',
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
  atsPill: {
    backgroundColor: '#EFFCD3',
    borderWidth: 1,
    borderColor: '#98DA18',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
    flexShrink: 0,
  },
  atsPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#2F4F00',
    fontVariant: ['tabular-nums'],
  },
  tailorDetailText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: '#2B2E26',
  },
  tailorDetailMeta: {
    fontSize: 12,
    lineHeight: 17,
    color: '#5A5D54',
  },
  tailorWarnMeta: {
    fontSize: 12,
    lineHeight: 17,
    color: '#92400E',
    fontWeight: '600',
  },
  cardActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  compactActionBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  compactActionBtnRow: {
    flexDirection: 'row',
    gap: 6,
  },
  compactActionText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#121212',
  },
  compactRefreshBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    backgroundColor: '#EFFCD3',
    borderWidth: 1,
    borderColor: '#2F4F00',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  compactRefreshText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#2F4F00',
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
  snapshotCard: {
    backgroundColor: '#FAFBF7',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    borderRadius: Radius.md,
    padding: 14,
    gap: 8,
  },
  snapshotTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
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
    minHeight: 44,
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
  billingCaptionLeft: {
    fontSize: 11.5,
    color: '#5A5D54',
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
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.1,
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
  draftGmailPill: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    backgroundColor: '#B8F23E',
    borderWidth: 1,
    borderColor: '#98DA18',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  draftActionText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.1,
    color: '#121212',
  },
  draftCopiedText: {
    color: '#2F4F00',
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
  webNoDefaultOutline: {
    outlineStyle: 'none',
  } as any,
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 2,
  } as any,
});
