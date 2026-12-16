import React, { useEffect } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from 'react-native-reanimated';
import { router } from 'expo-router';
import { ArrowLeft, Bookmark, Bot, ExternalLink, MapPin } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import * as WebBrowser from 'expo-web-browser';
import { Colors, Radius } from '@/constants/theme';
import { Job } from '../vacancies.types';
import { Body, Display, Heading, Label } from '@/components/atoms/typography';
import { BadgeChip } from '@/components/atoms/badge-chip';
import { PillButton } from '@/components/atoms/pill-button';
import { StageStepCard } from './stage-step-card';
import { CompanyLogo } from '@/components/atoms/company-logo';
import { usePipeline } from '@/modules/pipeline';

interface JobDetailModalProps {
  job: Job | null;
  visible: boolean;
  onClose: () => void;
}

export function JobDetailModal({
  job,
  visible,
  onClose,
}: JobDetailModalProps) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { allItems, create, remove, updateStage } = usePipeline();

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose, visible]);

  if (!job) return null;

  const existingItem = allItems.find(i => i.job.id === job.id);
  const isSaved = Boolean(existingItem);
  const canApply = !existingItem || existingItem.stage === 'scouted' || existingItem.stage === 'shortlisted';
  const interviewStages = job.interviewStages ?? [];

  const handleApply = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (job.rawUrl) {
      void WebBrowser.openBrowserAsync(job.rawUrl);
    }
    if (existingItem) {
      await updateStage(existingItem.id, 'applied');
    } else {
      await create({ job, stage: 'applied' });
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
    onClose();
    router.push({
      pathname: '/agent' as any,
      params: existingItem
        ? { pipelineItemId: existingItem.id, contextLabel }
        : { vacancyId: job.id, contextLabel },
    });
  };

  return (
    <Modal
      visible={visible}
      animationType={reducedMotion ? 'fade' : 'slide'}
      presentationStyle="pageSheet"
      onRequestClose={onClose}>
      <SafeAreaView style={styles.modalContainer} edges={['top', 'left', 'right']}>
        <View style={styles.sheetWrapper}>
          {/* Navigation Bar */}
          <View style={styles.navBar}>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Back to previous screen"
              style={state => [
                styles.navButton,
                state.pressed && styles.pressedFade,
                Platform.OS === 'web' && (state as { focused?: boolean }).focused
                  ? styles.webFocusRing
                  : null,
              ]}>
              <ArrowLeft size={20} color="#121212" />
              <Label style={styles.navText}>Back</Label>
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
                <BadgeChip label={job.salary} variant="lime" />
                <BadgeChip label={job.workplaceType} variant="neutral" />
                <BadgeChip label={job.employmentType} variant="outline" />
              </View>

              {job.rawUrl ? (
                <Pressable
                  onPress={() => {
                    void WebBrowser.openBrowserAsync(job.rawUrl!);
                  }}
                  style={state => [
                    styles.sourceLinkButton,
                    state.pressed && styles.pressedFade,
                    Platform.OS === 'web' && (state as any).focused && styles.webFocusRing,
                  ]}
                  accessibilityRole="link"
                  accessibilityLabel="View original job listing">
                  <ExternalLink size={14} color="#121212" />
                  <Label style={styles.sourceLinkText}>View original listing</Label>
                </Pressable>
              ) : null}
            </View>

            {job.description?.trim() ? (
              <>
                <View style={styles.sectionHeader}>
                  <Heading style={styles.sectionTitle}>About this role</Heading>
                </View>
                <View style={styles.descriptionCard}>
                  <Body style={styles.descriptionText}>{job.description.trim()}</Body>
                </View>
              </>
            ) : null}

            {job.requirements && job.requirements.length > 0 ? (
              <>
                <View style={styles.sectionHeader}>
                  <Heading style={styles.sectionTitle}>Requirements</Heading>
                </View>
                <View style={styles.descriptionCard}>
                  <View style={styles.requirementsList}>
                    {job.requirements.map((req, idx) => (
                      <View key={`${idx}-${req.slice(0, 24)}`} style={styles.requirementRow}>
                        <View style={styles.requirementDot} />
                        <Body style={styles.requirementText}>{req}</Body>
                      </View>
                    ))}
                  </View>
                </View>
              </>
            ) : null}

            {!job.description?.trim() && (!job.requirements || job.requirements.length === 0) ? (
              <>
                <View style={styles.sectionHeader}>
                  <Heading style={styles.sectionTitle}>Role Details</Heading>
                </View>
                <View style={styles.emptyStagesCard}>
                  <Body style={styles.emptyStagesText}>
                    Full description and requirements were not provided by the source board. Use View original listing above for the complete posting.
                  </Body>
                </View>
              </>
            ) : null}

            {/* Company Interview Stages Guide Section */}
            <View style={styles.sectionHeader}>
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

            {interviewStages.length > 0 ? (
              <View style={styles.stagesList}>
                {interviewStages.map(stage => (
                  <StageStepCard key={stage.stageNumber} stage={stage} />
                ))}
              </View>
            ) : (
              <View style={styles.emptyStagesCard}>
                <Body style={styles.emptyStagesText}>
                  Interview stage details have not been published yet for this role.
                </Body>
              </View>
            )}
          </ScrollView>

          {/* Bottom CTA Bar: Visible when role is unapplied, scouted, or shortlisted */}
          {canApply ? (
            <View
              style={[
                styles.bottomBar,
                { paddingBottom: Math.max(insets.bottom + 12, 16) },
              ]}>
              <PillButton
                label="APPLY FOR THIS ROLE"
                variant="dark"
                onPress={handleApply}
                style={{ width: '100%' }}
              />
            </View>
          ) : null}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  sheetWrapper: {
    flex: 1,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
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
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 2,
  } as any,
});
