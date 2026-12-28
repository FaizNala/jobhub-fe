import React, { ComponentRef, useEffect, useRef, useState } from 'react';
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
import {
  ArrowLeft,
  Bookmark,
  BookmarkPlus,
  Briefcase,
  Check,
  ExternalLink,
  MapPin,
  X,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { Colors, Radius } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { Body, Display, Heading, Label } from '@/components/atoms/typography';
import { BadgeChip } from '@/components/atoms/badge-chip';
import { CompanyLogo } from '@/components/atoms/company-logo';
import { extractApiErrorMessage } from '@/services/api/api-client';
import { usePipeline } from '@/modules/pipeline';
import { useVacancyDetailsRefresh } from '../use-vacancy-details-refresh';
import { Job } from '../vacancies.types';
import { StageStepCard } from './stage-step-card';

interface JobDetailContentProps {
  job: Job;
  mode?: 'modal' | 'embedded';
  isLoadingDetails?: boolean;
  showMatchedCvTitle?: boolean;
  onClose?: () => void;
  onOpenTracker?: (pipelineItemId: string) => void;
}

const STAGE_PILL_LABELS: Record<string, string> = {
  scouted: 'SCOUTED',
  shortlisted: 'SHORTLIST',
  applied: 'APPLIED',
  interviewing: 'INTERVIEW',
  offered: 'OFFER',
  rejected: 'CLOSED',
};

export function JobDetailContent({
  job: incomingJob,
  mode = 'modal',
  isLoadingDetails: isLoadingDetailsProp,
  showMatchedCvTitle = false,
  onClose,
  onOpenTracker,
}: JobDetailContentProps) {
  const embeddedRefresh = useVacancyDetailsRefresh(
    incomingJob,
    mode === 'embedded' && isLoadingDetailsProp === undefined,
  );
  const job = (embeddedRefresh.job ?? incomingJob) as Job;
  const isLoadingDetails = isLoadingDetailsProp ?? embeddedRefresh.isLoadingDetails;
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const { allItems, create, remove } = usePipeline();

  const existingItem = allItems.find(i => i.job.id === job.id);
  const canUnsave = Boolean(
    existingItem &&
      (existingItem.stage === 'scouted' || existingItem.stage === 'shortlisted'),
  );
  const interviewStages = job.interviewStages ?? [];
  const hasDisclosedSalary = /\d/.test(job.salary);
  const matchScore = job.matchMeta?.score;
  const isStrongMatch = typeof matchScore === 'number' && matchScore >= 75;
  const matchBadgeLabel =
    typeof matchScore === 'number' && matchScore > 0
      ? showMatchedCvTitle && job.matchMeta?.matchedCvTitle && !job.matchMeta.isFallback
        ? `${matchScore}% · ${job.matchMeta.matchedCvTitle}`
        : `${matchScore}% fit`
      : null;
  const isEmbedded = mode === 'embedded';
  const embeddedScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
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
  const [lastJobId, setLastJobId] = useState<string>(job.id);
  if (job.id !== lastJobId) {
    setLastJobId(job.id);
    setSaveError(null);
  }

  useEffect(() => {
    if (isEmbedded) {
      embeddedScrollRef.current?.scrollTo({ y: 0, animated: false });
    }
  }, [job.id, isEmbedded]);

  const handleSaveToTracker = async () => {
    if (isSaving || existingItem) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      await create({ job, stage: 'shortlisted' });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err) {
      setSaveError(extractApiErrorMessage(err, 'Could not save role to Tracker.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveFromTracker = async () => {
    if (isSaving || !existingItem || !canUnsave) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      await remove(existingItem.id);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    } catch (err) {
      setSaveError(extractApiErrorMessage(err, 'Could not remove role from Tracker.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenTracker = () => {
    if (!existingItem) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (onOpenTracker) {
      onOpenTracker(existingItem.id);
      return;
    }
    onClose?.();
    router.push(`/jobs?itemId=${encodeURIComponent(existingItem.id)}` as any);
  };

  const normalizedDescription = (job.description ?? '')
    .toLowerCase()
    .replace(/^[\s•\-*]+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();

  const uniqueRequirements = (job.requirements ?? []).filter(req => {
    const cleanReq = req
      .toLowerCase()
      .replace(/^[\s•\-*]+/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleanReq) return false;
    return !normalizedDescription || !normalizedDescription.includes(cleanReq);
  });

  const hasRoleDetails = Boolean(job.description?.trim() || uniqueRequirements.length > 0);
  const showHeaderSourceLink = Boolean(job.rawUrl && hasRoleDetails);

  const renderDetailsSections = (embedded: boolean) => (
    <>
      {job.description?.trim() ? (
        <View style={embedded ? styles.embeddedSection : undefined}>
          <View style={embedded ? styles.embeddedSectionHeader : styles.sectionHeader}>
            <Heading style={styles.sectionTitle}>About this role</Heading>
          </View>
          <View style={embedded ? styles.embeddedCard : styles.descriptionCard}>
            <Body style={styles.descriptionText}>{job.description.trim()}</Body>
          </View>
        </View>
      ) : null}

      {uniqueRequirements.length > 0 ? (
        <View style={embedded ? styles.embeddedSection : undefined}>
          <View style={embedded ? styles.embeddedSectionHeader : styles.sectionHeader}>
            <Heading style={styles.sectionTitle}>Requirements</Heading>
          </View>
          <View style={embedded ? styles.embeddedCard : styles.descriptionCard}>
            <View style={styles.requirementsList}>
              {uniqueRequirements.map((req, idx) => (
                <View key={`${idx}-${req.slice(0, 24)}`} style={styles.requirementRow}>
                  <View style={styles.requirementDot} />
                  <Body style={styles.requirementText}>{req}</Body>
                </View>
              ))}
            </View>
          </View>
        </View>
      ) : null}

      {!hasRoleDetails ? (
        <View style={embedded ? styles.embeddedSection : undefined}>
          <View style={embedded ? styles.embeddedSectionHeader : styles.sectionHeader}>
            <Heading style={styles.sectionTitle}>Role Details</Heading>
          </View>
          <View
            style={[
              embedded ? styles.embeddedCard : styles.emptyStagesCard,
              styles.emptyDetailsContent,
              !embedded && styles.emptyDetailsContentCentered,
            ]}>
            <Body style={[styles.emptyStagesText, embedded && styles.textLeft]}>
              {isLoadingDetails
                ? 'Loading full job details...'
                : 'Full description and requirements were not provided by the source board.'}
            </Body>
            {isLoadingDetails ? (
              <ActivityIndicator size="small" color="#5A5D54" />
            ) : null}
            {job.rawUrl ? (
              <Pressable
                onPress={() => {
                  void WebBrowser.openBrowserAsync(job.rawUrl!);
                }}
                {...focusHandlers('empty-original')}
                style={state => [
                  styles.inlineSourceBtn,
                  embedded && styles.selfStart,
                  process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                    ? styles.webSurfaceHover
                    : null,
                  state.pressed && styles.pressedFade,
                  webFocusStyle('empty-original'),
                ]}
                accessibilityRole="link"
                accessibilityLabel="Open original job listing">
                <ExternalLink size={14} color="#121212" />
                <Label style={styles.inlineSourceText}>Open original listing</Label>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      {interviewStages.length > 0 ? (
        <View style={embedded ? styles.embeddedSection : undefined}>
          <View style={embedded ? styles.embeddedSectionHeader : styles.sectionHeader}>
            <Heading style={styles.sectionTitle}>Interview Stages</Heading>
            <BadgeChip
              label={
                interviewStages.length === 1
                  ? '1 Stage'
                  : `${interviewStages.length} Stages`
              }
              variant="neutral"
            />
          </View>

          <View style={embedded ? styles.embeddedStagesList : styles.stagesList}>
            {interviewStages.map(stage => (
              <StageStepCard key={stage.stageNumber} stage={stage} />
            ))}
          </View>
        </View>
      ) : null}
    </>
  );

  if (isEmbedded) {
    return (
      <View style={styles.embeddedWrapper}>
        <ScrollView
          ref={embeddedScrollRef}
          style={styles.embeddedScroll}
          showsVerticalScrollIndicator={true}
          contentContainerStyle={styles.embeddedScrollContainer}>
          <View style={styles.embeddedHeader}>
            <View style={styles.embeddedIdentityRow}>
              <CompanyLogo company={job.company} size={48} />
              <View style={styles.embeddedTitleCol}>
                <Heading style={styles.embeddedTitle} numberOfLines={2}>
                  {job.title}
                </Heading>
                <Label style={styles.embeddedCompany}>{job.company}</Label>
                <View style={styles.embeddedLocationRow}>
                  <MapPin size={13} color="#5A5D54" />
                  <Body style={styles.locationDetail} numberOfLines={2}>
                    {job.location} · {job.workplaceType}
                  </Body>
                </View>
              </View>

              {showHeaderSourceLink ? (
                <Pressable
                  onPress={() => {
                    void WebBrowser.openBrowserAsync(job.rawUrl!);
                  }}
                  {...focusHandlers('emb-original')}
                  style={state => [
                    styles.embeddedSourceLink,
                    process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                      ? styles.webSurfaceHover
                      : null,
                    state.pressed && styles.pressedFade,
                    webFocusStyle('emb-original'),
                  ]}
                  accessibilityRole="link"
                  accessibilityLabel="View original job listing">
                  <ExternalLink size={13} color="#121212" />
                  <Label style={styles.embeddedSourceText}>Original listing</Label>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.embeddedToolbarRow}>
              <View style={styles.embeddedBadges}>
                {hasDisclosedSalary ? (
                  <View style={styles.salaryMetaPill}>
                    <Label style={styles.salaryMetaPillText}>{job.salary}</Label>
                  </View>
                ) : (
                  <BadgeChip label={job.salary} variant="neutral" />
                )}
                {matchBadgeLabel ? (
                  isStrongMatch ? (
                    <View style={styles.strongFitMetaPill}>
                      <Label style={styles.strongFitMetaPillText}>{matchBadgeLabel}</Label>
                    </View>
                  ) : (
                    <BadgeChip label={matchBadgeLabel} variant="outline" />
                  )
                ) : null}
                <BadgeChip label={job.employmentType} variant="outline" />
              </View>

              <View style={styles.embeddedActions}>
                {existingItem ? (
                  <>
                    {canUnsave ? (
                      <Pressable
                        onPress={() => {
                          void handleRemoveFromTracker();
                        }}
                        disabled={isSaving}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: isSaving }}
                        accessibilityLabel="Remove from Tracker"
                        {...focusHandlers('emb-unsave')}
                        style={state => [
                          styles.embeddedIconBtn,
                          styles.savedActive,
                          isSaving && styles.disabledBtn,
                          state.pressed && !isSaving && styles.pressedFade,
                          webFocusStyle('emb-unsave'),
                        ]}>
                        <Bookmark size={17} color="#121212" fill="#B8F23E" />
                      </Pressable>
                    ) : (
                      <View style={styles.stageStatusPill}>
                        <Check size={13} color="#2F4F00" strokeWidth={2.5} />
                        <Label style={styles.stageStatusPillText}>
                          {STAGE_PILL_LABELS[existingItem.stage] ?? existingItem.stage.toUpperCase()}
                        </Label>
                      </View>
                    )}

                    <Pressable
                      onPress={handleOpenTracker}
                      accessibilityRole="button"
                      accessibilityLabel={`Open ${job.title} in Tracker`}
                      {...focusHandlers('emb-open-tracker')}
                      style={state => [
                        styles.embeddedOpenTrackerBtn,
                        process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                          ? styles.webLimeHover
                          : null,
                        state.pressed && styles.pressedFade,
                        webFocusStyle('emb-open-tracker'),
                      ]}>
                      <Briefcase size={15} color="#121212" strokeWidth={2.2} />
                      <Label style={styles.embeddedOpenTrackerText}>Open in Tracker</Label>
                    </Pressable>
                  </>
                ) : (
                  <Pressable
                    onPress={() => {
                      void handleSaveToTracker();
                    }}
                    disabled={isSaving}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: isSaving }}
                    accessibilityLabel={`Save ${job.title} to Tracker`}
                    {...focusHandlers('emb-save')}
                    style={state => [
                      styles.embeddedSaveBtn,
                      isSaving && styles.disabledBtn,
                      process.env.EXPO_OS === 'web' && !isSaving && (state as { hovered?: boolean }).hovered
                        ? styles.webDarkHover
                        : null,
                      state.pressed && !isSaving && styles.pressedFade,
                      webFocusStyle('emb-save'),
                    ]}>
                    {isSaving ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <BookmarkPlus size={15} color="#FFFFFF" strokeWidth={2.2} />
                        <Label style={styles.embeddedSaveText}>Save to Tracker</Label>
                      </>
                    )}
                  </Pressable>
                )}
              </View>
            </View>

            {saveError ? (
              <View style={styles.errorBanner} accessibilityLiveRegion="polite">
                <Body style={styles.errorBannerText}>{saveError}</Body>
              </View>
            ) : null}
          </View>

          <View style={styles.embeddedBody}>{renderDetailsSections(true)}</View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.sheetWrapper, isDesktop && styles.sheetWrapperDesktop]}>
      {/* Modal / Drawer Navigation Bar */}
      <View style={styles.navBar}>
        <Pressable
          onPress={onClose}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={isDesktop ? 'Close job details' : 'Back to previous screen'}
          {...focusHandlers('modal-back')}
          style={state => [
            styles.navButton,
            state.pressed && styles.pressedFade,
            webFocusStyle('modal-back'),
          ]}>
          {isDesktop ? (
            <X size={18} color="#121212" />
          ) : (
            <ArrowLeft size={20} color="#121212" />
          )}
          <Label style={styles.navText}>{isDesktop ? 'Close' : 'Back'}</Label>
        </Pressable>

        {canUnsave ? (
          <Pressable
            onPress={() => {
              void handleRemoveFromTracker();
            }}
            disabled={isSaving}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityState={{ disabled: isSaving }}
            accessibilityLabel="Remove from Tracker"
            {...focusHandlers('modal-unsave')}
            style={state => [
              styles.saveButton,
              styles.savedActive,
              isSaving && styles.disabledBtn,
              state.pressed && !isSaving && styles.pressedFade,
              webFocusStyle('modal-unsave'),
            ]}>
            <Bookmark size={18} color="#121212" fill="#B8F23E" />
          </Pressable>
        ) : existingItem ? (
          <View style={styles.stageStatusPill}>
            <Check size={13} color="#2F4F00" strokeWidth={2.5} />
            <Label style={styles.stageStatusPillText}>
              {STAGE_PILL_LABELS[existingItem.stage] ?? existingItem.stage.toUpperCase()}
            </Label>
          </View>
        ) : null}
      </View>

      <ScrollView
        style={styles.scrollArea}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        {/* Role & Company Hero Card */}
        <View style={styles.heroCard}>
          <CompanyLogo company={job.company} size={56} />

          <Display style={styles.titleDisplay}>{job.title}</Display>
          <Heading style={styles.companyHeading}>{job.company}</Heading>
          <View style={styles.locationContainer}>
            <MapPin size={13} color="#5A5D54" />
            <Body style={styles.locationDetail}>
              {job.location} · {job.workplaceType}
            </Body>
          </View>

          <View style={styles.metaPillsRow}>
            {hasDisclosedSalary ? (
              <View style={styles.salaryMetaPill}>
                <Label style={styles.salaryMetaPillText}>{job.salary}</Label>
              </View>
            ) : (
              <BadgeChip label={job.salary} variant="neutral" />
            )}
            {matchBadgeLabel ? (
              isStrongMatch ? (
                <View style={styles.strongFitMetaPill}>
                  <Label style={styles.strongFitMetaPillText}>{matchBadgeLabel}</Label>
                </View>
              ) : (
                <BadgeChip label={matchBadgeLabel} variant="outline" />
              )
            ) : null}
            <BadgeChip label={job.employmentType} variant="outline" />
          </View>

          {showHeaderSourceLink ? (
            <Pressable
              onPress={() => {
                void WebBrowser.openBrowserAsync(job.rawUrl!);
              }}
              {...focusHandlers('modal-original')}
              style={state => [
                styles.sourceLinkButton,
                state.pressed && styles.pressedFade,
                webFocusStyle('modal-original'),
              ]}
              accessibilityRole="link"
              accessibilityLabel="View original job listing">
              <ExternalLink size={14} color="#121212" />
              <Label style={styles.sourceLinkText}>View original listing</Label>
            </Pressable>
          ) : null}
        </View>

        {renderDetailsSections(false)}
      </ScrollView>

      {/* Bottom Discovery Action Bar */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: isDesktop ? 16 : Math.max(insets.bottom + 12, 16) },
        ]}>
        {saveError ? (
          <View style={[styles.errorBanner, styles.bottomErrorBanner]} accessibilityLiveRegion="polite">
            <Body style={styles.errorBannerText}>{saveError}</Body>
          </View>
        ) : null}

        {existingItem ? (
          <Pressable
            onPress={handleOpenTracker}
            accessibilityRole="button"
            accessibilityLabel={`Open ${job.title} in Tracker`}
            {...focusHandlers('modal-open-tracker')}
            style={state => [
              styles.bottomOpenTrackerBtn,
              process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                ? styles.webLimeHover
                : null,
              state.pressed && styles.pressedFade,
              webFocusStyle('modal-open-tracker'),
            ]}>
            <Briefcase size={16} color="#121212" strokeWidth={2.3} />
            <Label style={styles.bottomOpenTrackerText}>Open in Tracker</Label>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => {
              void handleSaveToTracker();
            }}
            disabled={isSaving}
            accessibilityRole="button"
            accessibilityState={{ disabled: isSaving }}
            accessibilityLabel={`Save ${job.title} to Tracker`}
            {...focusHandlers('modal-save')}
            style={state => [
              styles.bottomSaveBtn,
              isSaving && styles.disabledBtn,
              process.env.EXPO_OS === 'web' && !isSaving && (state as { hovered?: boolean }).hovered
                ? styles.webDarkHover
                : null,
              state.pressed && !isSaving && styles.pressedFade,
              webFocusStyle('modal-save'),
            ]}>
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <BookmarkPlus size={16} color="#FFFFFF" strokeWidth={2.3} />
                <Label style={styles.bottomSaveText}>Save to Tracker</Label>
              </>
            )}
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheetWrapper: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  sheetWrapperDesktop: {
    maxWidth: '100%',
  },
  embeddedWrapper: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#FFFFFF',
  },
  embeddedHeader: {
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.border,
    gap: 12,
  },
  embeddedIdentityRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  embeddedTitleCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  embeddedTitle: {
    fontSize: 20,
    lineHeight: 25,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: -0.4,
  },
  embeddedCompany: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#121212',
  },
  embeddedLocationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    marginTop: 1,
  },
  embeddedToolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
  },
  embeddedActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
    flexWrap: 'wrap',
  },
  embeddedIconBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  embeddedSaveBtn: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: Radius.full,
    backgroundColor: Colors.light.darkAnchor,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  embeddedSaveText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  embeddedOpenTrackerBtn: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: Radius.full,
    backgroundColor: Colors.light.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  embeddedOpenTrackerText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: 0.2,
  },
  stageStatusPill: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: Radius.full,
    backgroundColor: '#EFFCD3',
    borderWidth: 1,
    borderColor: '#98DA18',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  stageStatusPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#2F4F00',
    letterSpacing: 0.4,
  },
  embeddedBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  salaryMetaPill: {
    backgroundColor: '#F4F6F0',
    borderWidth: 1,
    borderColor: '#DCE2D3',
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  salaryMetaPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#121212',
  },
  strongFitMetaPill: {
    backgroundColor: '#EFFCD3',
    borderWidth: 1,
    borderColor: '#C5E88B',
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  strongFitMetaPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2F4F00',
    fontVariant: ['tabular-nums'],
  },
  emptyDetailsContent: {
    gap: 12,
  },
  emptyDetailsContentCentered: {
    alignItems: 'center',
  },
  selfStart: {
    alignSelf: 'flex-start',
  },
  inlineSourceBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  inlineSourceText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#121212',
  },
  embeddedSourceLink: {
    alignSelf: 'flex-start',
    flexShrink: 0,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: Colors.light.background,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  embeddedSourceText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#121212',
  },
  embeddedScroll: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    ...(process.env.EXPO_OS === 'web'
      ? ({
          scrollbarWidth: 'thin',
          scrollbarColor: '#C8CEC0 transparent',
        } as any)
      : null),
  },
  embeddedScrollContainer: {
    paddingBottom: 24,
  },
  embeddedBody: {
    paddingHorizontal: 22,
    paddingTop: 18,
    gap: 18,
  },
  embeddedSection: {
    gap: 10,
  },
  embeddedSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  embeddedCard: {
    padding: 16,
    borderRadius: Radius.md,
    backgroundColor: '#FAFBF7',
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  embeddedStagesList: {
    gap: 10,
  },
  scrollArea: {
    flex: 1,
    minHeight: 0,
  },
  navBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.border,
    backgroundColor: '#FFFFFF',
  },
  navButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 4,
    borderRadius: Radius.sm,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  navText: {
    fontSize: 14,
    color: '#121212',
  },
  saveButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  savedActive: {
    backgroundColor: '#EFF3E8',
    borderColor: '#98DA18',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  heroCard: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 24,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.border,
    gap: 12,
  },
  companyHeading: {
    fontSize: 15,
    color: '#5A5D54',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  titleDisplay: {
    fontSize: 24,
    lineHeight: 28,
    textAlign: 'center',
    color: '#121212',
    fontWeight: '800',
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  locationDetail: {
    fontSize: 13,
    color: '#5A5D54',
  },
  metaPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
    justifyContent: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 24,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    color: '#121212',
    fontWeight: '700',
  },
  stagesList: {
    paddingHorizontal: 20,
    gap: 12,
  },
  emptyStagesCard: {
    marginHorizontal: 20,
    padding: 16,
    borderRadius: Radius.md,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  emptyStagesText: {
    fontSize: 13,
    lineHeight: 19,
    color: '#5A5D54',
    textAlign: 'center',
  },
  textLeft: {
    textAlign: 'left',
  },
  sourceLinkButton: {
    marginTop: 4,
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  sourceLinkText: {
    fontSize: 13,
    color: '#121212',
    fontWeight: '600',
  },
  descriptionCard: {
    marginHorizontal: 20,
    padding: 16,
    borderRadius: Radius.md,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  descriptionText: {
    fontSize: 14,
    lineHeight: 21,
    color: '#2B2E26',
  },
  requirementsList: {
    gap: 10,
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
    fontSize: 13.5,
    lineHeight: 20,
    color: '#2B2E26',
  },
  bottomBar: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: Colors.light.border,
  },
  bottomSaveBtn: {
    width: '100%',
    minHeight: 48,
    borderRadius: Radius.full,
    backgroundColor: Colors.light.darkAnchor,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  bottomSaveText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.15,
  },
  bottomOpenTrackerBtn: {
    width: '100%',
    minHeight: 48,
    borderRadius: Radius.full,
    backgroundColor: Colors.light.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  bottomOpenTrackerText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#121212',
    letterSpacing: 0.15,
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  bottomErrorBanner: {
    marginBottom: 10,
  },
  errorBannerText: {
    fontSize: 12,
    color: '#991B1B',
  },
  disabledBtn: {
    opacity: 0.6,
    ...(Platform.OS === 'web' ? ({ cursor: 'not-allowed' } as any) : null),
  },
  pressedFade: {
    opacity: 0.78,
  },
  webSurfaceHover: {
    backgroundColor: '#F4F6F0',
  },
  webDarkHover: {
    backgroundColor: '#252622',
  },
  webLimeHover: {
    backgroundColor: '#C5F65D',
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
