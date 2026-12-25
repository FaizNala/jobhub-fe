import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Check, ExternalLink, FileText, X } from 'lucide-react-native';
import { AdaptiveModal } from '@/components/organisms/adaptive-modal';
import { Body, Heading, Label } from '@/components/atoms/typography';
import { Colors, ControlPresets, Radius } from '@/constants/theme';
import { ApiRequestError, extractApiErrorMessage } from '@/services/api/api-client';
import { useCandidateProfile } from '@/modules/cv-studio/cv.hooks';
import { useCvDocuments, useTailorCv } from '@/modules/cv-studio/cv-documents.hooks';
import { exportResumePdf, shareResumePdf } from '@/modules/cv-studio/cv-pdf.service';
import type { TailorCvOutcome } from '@/modules/cv-studio/cv.types';
import type { Job } from '../vacancies.types';

export interface ApplyConfirmModalProps {
  visible: boolean;
  job: Job;
  onClose: () => void;
  onConfirmApply: (cvDocumentId?: string) => Promise<void>;
  onViewOnly: () => void;
}

export function ApplyConfirmModal(props: ApplyConfirmModalProps) {
  if (!props.visible) return null;
  // Key by job.id so switching jobs in Desktop Explore split view resets selection and errors.
  return <ApplyConfirmModalBody key={props.job.id} {...props} />;
}

function ApplyConfirmModalBody({
  visible,
  job,
  onClose,
  onConfirmApply,
  onViewOnly,
}: ApplyConfirmModalProps) {
  const insets = useSafeAreaInsets();
  const { profile } = useCandidateProfile();
  const { documents, isLoading } = useCvDocuments(visible);
  const tailorCv = useTailorCv();

  // Never list tailored CVs created for other companies or vacancies.
  const sortedDocuments = useMemo(() => {
    const eligible = documents.filter(
      (d) =>
        d.kind === 'base' ||
        (d.kind === 'tailored' && d.targetVacancyId === job.id)
    );
    return [...eligible].sort((a, b) => {
      const rank = (d: typeof a) => {
        if (d.kind === 'tailored' && d.targetVacancyId === job.id) return 0;
        if (d.kind === 'base' && d.isPrimary) return 1;
        return 2;
      };
      return rank(a) - rank(b);
    });
  }, [documents, job.id]);

  const existingTailored = sortedDocuments.find(
    (d) => d.kind === 'tailored' && d.targetVacancyId === job.id
  );
  const defaultCvId =
    existingTailored?.id ??
    sortedDocuments.find((d) => d.id === job.matchMeta?.matchedCvId)?.id ??
    sortedDocuments.find((d) => d.isPrimary)?.id ??
    sortedDocuments[0]?.id ??
    '';

  const [selectedCvId, setSelectedCvId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isInsufficientCredits, setIsInsufficientCredits] = useState(false);
  const [tailorOutcome, setTailorOutcome] = useState<TailorCvOutcome | null>(null);

  const effectiveCvId = selectedCvId || defaultCvId;
  const selectedDoc = sortedDocuments.find((d) => d.id === effectiveCvId) ?? null;

  const baseSource =
    sortedDocuments.find((d) => d.id === effectiveCvId && d.kind === 'base' && !d.isReadOnly) ??
    sortedDocuments.find((d) => d.kind === 'base' && d.isPrimary) ??
    sortedDocuments.find((d) => d.kind === 'base' && !d.isReadOnly);

  const handleTailorInline = async () => {
    setErrorText(null);
    setIsInsufficientCredits(false);
    setTailorOutcome(null);
    try {
      const outcome = await tailorCv.mutateAsync({
        vacancyId: job.id,
        sourceCvId: baseSource?.id,
      });
      setTailorOutcome(outcome);
      setSelectedCvId(outcome.cvDocument.id);
    } catch (err) {
      setIsInsufficientCredits(err instanceof ApiRequestError && err.status === 402);
      setErrorText(extractApiErrorMessage(err, 'Could not tailor CV right now.'));
    }
  };

  const handlePreviewSelected = async () => {
    if (!selectedDoc) return;
    if (profile) {
      const ok =
        Platform.OS === 'web'
          ? await exportResumePdf(profile, selectedDoc, selectedDoc.templateId)
          : await shareResumePdf(profile, selectedDoc, selectedDoc.templateId);
      if (ok) return;
    }
    onClose();
    router.push(`/cv?cvId=${encodeURIComponent(selectedDoc.id)}&view=preview` as any);
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    setErrorText(null);
    try {
      await onConfirmApply(effectiveCvId || undefined);
      onClose();
    } catch (err) {
      setErrorText(extractApiErrorMessage(err, 'Could not mark as applied.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdaptiveModal
      visible={visible}
      onClose={onClose}
      maxWidth={480}
      accessibilityLabel="Close apply confirmation"
    >
      <View
        style={[
          styles.sheet,
          { paddingBottom: Math.max(insets.bottom + 12, 20) },
        ]}
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Heading style={styles.title}>Select CV for this application</Heading>
            <Body numberOfLines={1} style={styles.subtitle}>
              {job.title} @ {job.company}
            </Body>
          </View>
          <Pressable
            onPress={onClose}
            style={(state) => [
              styles.closeBtn,
              state.pressed && styles.pressedFade,
              Platform.OS === 'web' && (state as { focused?: boolean }).focused
                ? styles.webFocusRing
                : null,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Close apply confirmation"
          >
            <X size={18} color="#121212" />
          </Pressable>
        </View>

        {errorText ? (
          <View style={styles.errorBox} accessibilityLiveRegion="polite">
            <Body style={styles.errorText}>{errorText}</Body>
            {isInsufficientCredits ? (
              <Pressable
                onPress={() => {
                  onClose();
                  router.push('/billing' as any);
                }}
                accessibilityRole="button"
                style={(state) => [styles.tailorOpenBtn, { marginTop: 8 }, state.pressed && styles.pressedFade]}
              >
                <Label style={styles.tailorOpenBtnText}>Top up in Billing</Label>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
          {isLoading && sortedDocuments.length === 0 ? (
            <View style={styles.loadingRow} accessibilityLiveRegion="polite">
              <ActivityIndicator size="small" color="#121212" />
              <Body style={styles.emptyText}>Loading your CVs...</Body>
            </View>
          ) : sortedDocuments.length === 0 ? (
            <Body style={styles.emptyText}>
              No saved CV yet. You can still open the listing and mark applied.
            </Body>
          ) : (
            sortedDocuments.map((doc) => {
              const active = doc.id === effectiveCvId;
              const isJobTailored =
                doc.kind === 'tailored' && doc.targetVacancyId === job.id;
              const metaLabel = isJobTailored
                ? 'Tailored for this job'
                : doc.isPrimary
                ? 'Primary Role CV'
                : doc.kind === 'tailored'
                ? doc.targetCompany
                  ? `Tailored for ${doc.targetCompany}`
                  : doc.targetVacancyTitle
                  ? `Tailored for ${doc.targetVacancyTitle}`
                  : 'Tailored for another role'
                : doc.targetRole || 'Role CV';
              return (
                <Pressable
                  key={doc.id}
                  onPress={() => setSelectedCvId(doc.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  style={(state) => [
                    styles.cvRow,
                    active && styles.cvRowActive,
                    state.pressed && styles.pressedFade,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
                  ]}
                >
                  <View style={styles.cvInfo}>
                    <Body numberOfLines={1} style={styles.cvTitle}>
                      {doc.title || doc.targetRole || 'Untitled CV'}
                    </Body>
                    <Body numberOfLines={1} style={styles.cvMeta}>
                      {metaLabel}
                    </Body>
                  </View>
                  {active ? <Check size={16} color="#121212" strokeWidth={2.5} /> : null}
                </Pressable>
              );
            })
          )}
        </ScrollView>

        {tailorOutcome ? (
          <View style={styles.tailorSummaryBox} accessibilityLiveRegion="polite">
            <View style={styles.tailorSummaryTop}>
              <Label style={styles.tailorSummaryTitle}>
                {tailorOutcome.updated ? 'Tailored CV Refreshed' : 'Tailored CV Ready'}
              </Label>
              <Label style={styles.tailorScorePill}>
                {`ATS ${tailorOutcome.atsBefore.score}% -> ${tailorOutcome.atsAfter.score}%`}
              </Label>
            </View>
            {tailorOutcome.report.suggestedSkillsToConfirm.length > 0 ? (
              <Body style={styles.tailorSummaryMeta} numberOfLines={2}>
                {`Missing JD skills to confirm: ${tailorOutcome.report.suggestedSkillsToConfirm.slice(0, 5).join(', ')}`}
              </Body>
            ) : null}
            {!tailorOutcome.report.verified && tailorOutcome.report.unverifiedClaims.length > 0 ? (
              <Body style={styles.tailorWarnMeta} numberOfLines={2}>
                {`Review numeric claim(s): ${tailorOutcome.report.unverifiedClaims.slice(0, 4).join(', ')}`}
              </Body>
            ) : null}
            <Pressable
              onPress={() => {
                onClose();
                router.push(`/cv?cvId=${encodeURIComponent(tailorOutcome.cvDocument.id)}&view=preview` as any);
              }}
              accessibilityRole="button"
              style={(state) => [styles.tailorOpenBtn, state.pressed && styles.pressedFade]}
            >
              <Label style={styles.tailorOpenBtnText}>Review in CV Studio</Label>
            </Pressable>
          </View>
        ) : null}

        {selectedDoc || baseSource ? (
          <View style={styles.utilitySection}>
            <View style={styles.utilityRow}>
              {selectedDoc ? (
                <Pressable
                  onPress={() => void handlePreviewSelected()}
                  accessibilityRole="button"
                  style={(state) => [
                    styles.utilityBtn,
                    state.pressed && styles.pressedFade,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
                  ]}
                >
                  <Label style={styles.utilityBtnText}>
                    {Platform.OS === 'web' ? 'Preview / Print' : 'Preview / Share'}
                  </Label>
                </Pressable>
              ) : null}

              {baseSource ? (
                <Pressable
                  onPress={handleTailorInline}
                  disabled={tailorCv.isPending}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: tailorCv.isPending }}
                  style={(state) => [
                    styles.tailorBtn,
                    tailorCv.isPending && styles.disabled,
                    state.pressed && styles.pressedFade,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
                  ]}
                >
                  {tailorCv.isPending ? (
                    <ActivityIndicator size="small" color="#2F4F00" />
                  ) : (
                    <FileText size={14} color="#2F4F00" />
                  )}
                  <Label style={styles.tailorBtnText}>
                    {existingTailored ? 'Refresh Tailored' : 'Tailor CV'}
                  </Label>
                </Pressable>
              ) : null}
            </View>
            {baseSource ? (
              <Body style={styles.utilityCaption}>
                AI tailoring bills actual usage (min 25 cr).
              </Body>
            ) : null}
          </View>
        ) : null}

        <View style={styles.actions}>
          <Pressable
            onPress={handleConfirm}
            disabled={submitting}
            accessibilityRole="button"
            accessibilityState={{ disabled: submitting }}
            style={(state) => [
              styles.primaryBtn,
              submitting && styles.disabled,
              state.pressed && styles.pressedFade,
              Platform.OS === 'web' && (state as { focused?: boolean }).focused
                ? styles.webFocusRing
                : null,
            ]}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <ExternalLink size={14} color="#FFFFFF" />
                <Label style={styles.primaryBtnText}>Open Listing & Mark Applied</Label>
              </>
            )}
          </Pressable>
          <Pressable
            onPress={() => {
              onViewOnly();
              onClose();
            }}
            accessibilityRole="button"
            style={(state) => [
              styles.secondaryBtn,
              state.pressed && styles.pressedFade,
              Platform.OS === 'web' && (state as { focused?: boolean }).focused
                ? styles.webFocusRing
                : null,
            ]}
          >
            <Label style={styles.secondaryBtnText}>View listing without marking applied</Label>
          </Pressable>
        </View>
      </View>
    </AdaptiveModal>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    padding: 20,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#121212',
  },
  subtitle: {
    fontSize: 12,
    color: '#5A5D54',
  },
  closeBtn: {
    ...ControlPresets.iconCircle,
    width: 44,
    height: 44,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  list: {
    maxHeight: 220,
  },
  listContent: {
    gap: 8,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  emptyText: {
    fontSize: 12.5,
    color: '#5A5D54',
    paddingVertical: 8,
  },
  cvRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.sm,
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
    gap: 1,
  },
  cvTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#121212',
  },
  cvMeta: {
    fontSize: 11,
    color: '#5A5D54',
  },
  utilitySection: {
    gap: 6,
  },
  utilityRow: {
    flexDirection: 'row',
    gap: 8,
  },
  utilityBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  utilityBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#121212',
  },
  utilityCaption: {
    fontSize: 11.5,
    color: '#6B7065',
    textAlign: 'center',
  },
  tailorBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#2F4F00',
    backgroundColor: '#F5FBE7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  tailorBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2F4F00',
  },
  tailorSummaryBox: {
    backgroundColor: '#F5FBE7',
    borderWidth: 1,
    borderColor: '#B8F23E',
    borderRadius: Radius.sm,
    padding: 10,
    gap: 6,
  },
  tailorSummaryTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tailorSummaryTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#121212',
  },
  tailorScorePill: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#2F4F00',
    backgroundColor: '#EFFCD3',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  tailorSummaryMeta: {
    fontSize: 11.5,
    color: '#343830',
    lineHeight: 16,
  },
  tailorWarnMeta: {
    fontSize: 11.5,
    color: '#92400E',
    fontWeight: '600',
    lineHeight: 16,
  },
  tailorOpenBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  tailorOpenBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#121212',
  },
  actions: {
    gap: 6,
    marginTop: 2,
  },
  primaryBtn: {
    minHeight: 46,
    borderRadius: Radius.full,
    backgroundColor: '#121212',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  primaryBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  secondaryBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5A5D54',
  },
  errorBox: {
    backgroundColor: '#FEE2E2',
    borderRadius: Radius.sm,
    padding: 10,
  },
  errorText: {
    fontSize: 12,
    color: '#991B1B',
  },
  disabled: {
    opacity: 0.6,
  },
  pressedFade: {
    opacity: 0.8,
  },
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 2,
  } as any,
});
