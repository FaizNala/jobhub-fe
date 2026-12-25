import React, { ComponentRef, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  ArrowLeft,
  Bookmark,
  Bot,
  Check,
  ExternalLink,
  FileText,
  MapPin,
  X,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { Colors, Radius } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { Body, Display, Heading, Label } from '@/components/atoms/typography';
import { BadgeChip } from '@/components/atoms/badge-chip';
import { PillButton } from '@/components/atoms/pill-button';
import { CompanyLogo } from '@/components/atoms/company-logo';
import { usePipeline } from '@/modules/pipeline';
import { useCvDocuments } from '@/modules/cv-studio/cv-documents.hooks';
import { useHunterLaunchStore } from '@/modules/hunter/hunter-launch.store';
import { Job } from '../vacancies.types';
import { StageStepCard } from './stage-step-card';
import { ApplyConfirmModal } from './apply-confirm-modal';

interface JobDetailContentProps {
  job: Job;
  mode?: 'modal' | 'embedded';
  onClose?: () => void;
}

export function JobDetailContent({
  job,
  mode = 'modal',
  onClose,
}: JobDetailContentProps) {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const { allItems, create, remove, updateStage } = usePipeline();
  const { documents } = useCvDocuments(true);
  const tailoredForJob = documents.find(
    d => d.kind === 'tailored' && d.targetVacancyId === job.id,
  );

  const existingItem = allItems.find(i => i.job.id === job.id);
  const isSaved = Boolean(existingItem);
  const canApply =
    !existingItem ||
    existingItem.stage === 'scouted' ||
    existingItem.stage === 'shortlisted';
  const interviewStages = job.interviewStages ?? [];
  const hasDisclosedSalary = /\d/.test(job.salary);
  const matchBadgeLabel =
    typeof job.matchMeta?.score === 'number' && job.matchMeta.score > 0
      ? job.matchMeta.matchedCvTitle && !job.matchMeta.isFallback
        ? `${job.matchMeta.score}% · ${job.matchMeta.matchedCvTitle}`
        : `${job.matchMeta.score}% match`
      : null;
  const isEmbedded = mode === 'embedded';
  const embeddedScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [isApplyModalVisible, setIsApplyModalVisible] = useState(false);

  useEffect(() => {
    if (isEmbedded) {
      embeddedScrollRef.current?.scrollTo({ y: 0, animated: false });
    }
  }, [job.id, isEmbedded]);

  const handleApply = () => {
    Haptics.selectionAsync().catch(() => {});
    setIsApplyModalVisible(true);
  };

  const handleConfirmApply = async (cvDocumentId?: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (job.rawUrl) {
      void WebBrowser.openBrowserAsync(job.rawUrl);
    }
    if (existingItem) {
      await updateStage(existingItem.id, 'applied', cvDocumentId);
    } else {
      await create({ job, stage: 'applied', cvDocumentId });
    }
  };

  const handleViewListingOnly = () => {
    if (job.rawUrl) {
      void WebBrowser.openBrowserAsync(job.rawUrl);
    }
  };

  const handleToggleSave = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (existingItem) {
      await remove(existingItem.id);
    } else {
      await create({ job, stage: 'shortlisted' });
    }
  };

  const handleAskHunter = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const contextLabel = `${job.title} @ ${job.company}`;
    useHunterLaunchStore.getState().queueLaunch({
      title: contextLabel,
      focus: existingItem
        ? {
            kind: 'pipeline',
            pipelineItemId: existingItem.id,
            vacancyId: job.id,
            label: contextLabel,
          }
        : {
            kind: 'vacancy',
            vacancyId: job.id,
            label: contextLabel,
          },
    });
    onClose?.();
    router.push('/agent' as any);
  };

  const normalizedDescription = (job.description ?? '')
    .toLowerCase()
    .replace(/^[\s•\-*]+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();

  const uniqueRequirements = (job.requirements ?? []).filter((req) => {
    const cleanReq = req
      .toLowerCase()
      .replace(/^[\s•\-*]+/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleanReq) return false;
    return !normalizedDescription || !normalizedDescription.includes(cleanReq);
  });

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

      {!job.description?.trim() && uniqueRequirements.length === 0 ? (
        <View style={embedded ? styles.embeddedSection : undefined}>
          <View style={embedded ? styles.embeddedSectionHeader : styles.sectionHeader}>
            <Heading style={styles.sectionTitle}>Role Details</Heading>
          </View>
          <View style={embedded ? styles.embeddedCard : styles.emptyStagesCard}>
            <Body style={[styles.emptyStagesText, embedded && styles.textLeft]}>
              Full description and requirements were not provided by the source board. Use View original listing above for the complete posting.
            </Body>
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

              {job.rawUrl ? (
                <Pressable
                  onPress={() => {
                    void WebBrowser.openBrowserAsync(job.rawUrl!);
                  }}
                  style={state => [
                    styles.embeddedSourceLink,
                    process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                      ? styles.webSurfaceHover
                      : null,
                    state.pressed && styles.pressedFade,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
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
                <BadgeChip
                  label={job.salary}
                  variant={hasDisclosedSalary ? 'lime' : 'neutral'}
                />
                {matchBadgeLabel ? (
                  <BadgeChip
                    label={matchBadgeLabel}
                    variant={(job.matchMeta?.score ?? 0) >= 75 ? 'lime' : 'outline'}
                  />
                ) : null}
                <BadgeChip label={job.workplaceType} variant="neutral" />
                <BadgeChip label={job.employmentType} variant="outline" />
              </View>

              <View style={styles.embeddedActions}>
                {tailoredForJob ? (
                  <Pressable
                    onPress={() => {
                      onClose?.();
                      router.push(
                        `/cv?cvId=${encodeURIComponent(tailoredForJob.id)}&view=preview` as any,
                      );
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Open tailored CV for this role"
                    style={state => [
                      styles.embeddedSecondaryBtn,
                      process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                        ? styles.webTintHover
                        : null,
                      state.pressed && styles.pressedFade,
                      Platform.OS === 'web' && (state as { focused?: boolean }).focused
                        ? styles.webFocusRing
                        : null,
                    ]}>
                    <FileText size={15} color="#121212" />
                    <Label style={styles.askHunterNavText}>Tailored CV</Label>
                  </Pressable>
                ) : null}

                <Pressable
                  onPress={handleAskHunter}
                  accessibilityRole="button"
                  accessibilityLabel={`Ask Hunter AI about ${job.title} at ${job.company}`}
                  style={state => [
                    styles.embeddedSecondaryBtn,
                    process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                      ? styles.webTintHover
                      : null,
                    state.pressed && styles.pressedFade,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
                  ]}>
                  <Bot size={15} color="#121212" />
                  <Label style={styles.askHunterNavText}>Ask Hunter</Label>
                </Pressable>

                <Pressable
                  onPress={handleToggleSave}
                  accessibilityRole="button"
                  accessibilityLabel={isSaved ? 'Remove from shortlist' : 'Save to shortlist'}
                  style={state => [
                    styles.embeddedIconBtn,
                    isSaved && styles.savedActive,
                    process.env.EXPO_OS === 'web' &&
                    !isSaved &&
                    (state as { hovered?: boolean }).hovered
                      ? styles.webSurfaceHover
                      : null,
                    state.pressed && styles.pressedFade,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
                  ]}>
                  <Bookmark
                    size={17}
                    color={isSaved ? '#121212' : '#5A5D54'}
                    fill={isSaved ? '#B8F23E' : 'transparent'}
                  />
                </Pressable>

                {canApply ? (
                  <Pressable
                    onPress={handleApply}
                    accessibilityRole="button"
                    accessibilityLabel={`Apply for ${job.title}`}
                    style={state => [
                      styles.embeddedApplyBtn,
                      process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                        ? styles.webDarkHover
                        : null,
                      state.pressed && styles.pressedFade,
                      Platform.OS === 'web' && (state as { focused?: boolean }).focused
                        ? styles.webFocusRing
                        : null,
                    ]}>
                    <Label style={styles.embeddedApplyText}>Apply Now</Label>
                  </Pressable>
                ) : (
                  <View style={styles.appliedPill}>
                    <Check size={14} color="#2F4F00" strokeWidth={2.5} />
                    <Label style={styles.appliedPillText}>
                      {existingItem?.stage ? existingItem.stage.toUpperCase() : 'TRACKED'}
                    </Label>
                  </View>
                )}
              </View>
            </View>
          </View>

          <View style={styles.embeddedBody}>{renderDetailsSections(true)}</View>
        </ScrollView>

        <ApplyConfirmModal
          visible={isApplyModalVisible}
          job={job}
          onClose={() => setIsApplyModalVisible(false)}
          onConfirmApply={handleConfirmApply}
          onViewOnly={handleViewListingOnly}
        />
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
          style={state => [
            styles.navButton,
            state.pressed && styles.pressedFade,
            Platform.OS === 'web' && (state as { focused?: boolean }).focused
              ? styles.webFocusRing
              : null,
          ]}>
          {isDesktop ? (
            <X size={18} color="#121212" />
          ) : (
            <ArrowLeft size={20} color="#121212" />
          )}
          <Label style={styles.navText}>{isDesktop ? 'Close' : 'Back'}</Label>
        </Pressable>

        {/* Hunter + Bookmark Actions */}
        <View style={styles.navActions}>
          <Pressable
            onPress={handleAskHunter}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel={`Ask Hunter AI about ${job.title} at ${job.company}`}
            style={state => [
              styles.askHunterNavBtn,
              state.pressed && styles.pressedFade,
              Platform.OS === 'web' && (state as { focused?: boolean }).focused
                ? styles.webFocusRing
                : null,
            ]}>
            <Bot size={15} color="#121212" />
            <Label style={styles.askHunterNavText}>Ask Hunter</Label>
          </Pressable>

          <Pressable
            onPress={handleToggleSave}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={isSaved ? 'Remove from shortlist' : 'Save to shortlist'}
            style={state => [
              styles.saveButton,
              isSaved && styles.savedActive,
              state.pressed && styles.pressedFade,
              Platform.OS === 'web' && (state as { focused?: boolean }).focused
                ? styles.webFocusRing
                : null,
            ]}>
            <Bookmark
              size={18}
              color={isSaved ? '#121212' : '#5A5D54'}
              fill={isSaved ? '#B8F23E' : 'transparent'}
            />
          </Pressable>
        </View>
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
            <BadgeChip
              label={job.salary}
              variant={hasDisclosedSalary ? 'lime' : 'neutral'}
            />
            {matchBadgeLabel ? (
              <BadgeChip
                label={matchBadgeLabel}
                variant={(job.matchMeta?.score ?? 0) >= 75 ? 'lime' : 'outline'}
              />
            ) : null}
            <BadgeChip label={job.workplaceType} variant="neutral" />
            <BadgeChip label={job.employmentType} variant="outline" />
          </View>

          {job.rawUrl || tailoredForJob ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
              {tailoredForJob ? (
                <Pressable
                  onPress={() => {
                    onClose?.();
                    router.push(
                      `/cv?cvId=${encodeURIComponent(tailoredForJob.id)}&view=preview` as any,
                    );
                  }}
                  style={state => [
                    styles.sourceLinkButton,
                    state.pressed && styles.pressedFade,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Open tailored CV for this role">
                  <FileText size={14} color="#121212" />
                  <Label style={styles.sourceLinkText}>Open tailored CV</Label>
                </Pressable>
              ) : null}
              {job.rawUrl ? (
                <Pressable
                  onPress={() => {
                    void WebBrowser.openBrowserAsync(job.rawUrl!);
                  }}
                  style={state => [
                    styles.sourceLinkButton,
                    state.pressed && styles.pressedFade,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
                  ]}
                  accessibilityRole="link"
                  accessibilityLabel="View original job listing">
                  <ExternalLink size={14} color="#121212" />
                  <Label style={styles.sourceLinkText}>View original listing</Label>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>

        {renderDetailsSections(false)}
      </ScrollView>

      {/* Bottom CTA Bar: Visible when role is unapplied, scouted, or shortlisted */}
      {canApply ? (
        <View
          style={[
            styles.bottomBar,
            { paddingBottom: isDesktop ? 16 : Math.max(insets.bottom + 12, 16) },
          ]}>
          <PillButton
            label="APPLY FOR THIS ROLE"
            variant="dark"
            onPress={handleApply}
            style={{ width: '100%' }}
          />
        </View>
      ) : null}

      <ApplyConfirmModal
        visible={isApplyModalVisible}
        job={job}
        onClose={() => setIsApplyModalVisible(false)}
        onConfirmApply={handleConfirmApply}
        onViewOnly={handleViewListingOnly}
      />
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
  embeddedSecondaryBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#EFF3E8',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  embeddedIconBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  embeddedApplyBtn: {
    minHeight: 40,
    paddingHorizontal: 18,
    borderRadius: Radius.full,
    backgroundColor: Colors.light.darkAnchor,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  embeddedApplyText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  appliedPill: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    backgroundColor: '#EFFCD3',
    borderWidth: 1,
    borderColor: '#B8F23E',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  appliedPillText: {
    fontSize: 11.5,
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
  embeddedSourceLink: {
    alignSelf: 'flex-start',
    flexShrink: 0,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.border,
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
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  askHunterNavBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#EFF3E8',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  askHunterNavText: {
    fontSize: 12,
    fontWeight: '700',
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
    borderColor: '#B8F23E',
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
  pressedFade: {
    opacity: 0.78,
  },
  webSurfaceHover: {
    backgroundColor: '#F4F6F0',
  },
  webTintHover: {
    backgroundColor: '#E4EAD9',
  },
  webDarkHover: {
    backgroundColor: '#252622',
  },
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 2,
  } as any,
});
