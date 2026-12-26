import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Bookmark, Check, ChevronRight, MapPin } from 'lucide-react-native';
import { Job } from '@/modules/vacancies/vacancies.types';
import { usePipeline } from '@/modules/pipeline';
import { Body, Heading, Label, Text } from '@/components/atoms/typography';
import { BadgeChip } from '@/components/atoms/badge-chip';
import { CompanyLogo } from '@/components/atoms/company-logo';
import { Colors, ControlPresets, Radius, SurfacePresets } from '@/constants/theme';

interface InChatJobCardProps {
  job: Job;
  onViewDetail?: (job: Job) => void;
}

export function InChatJobCard({ job, onViewDetail }: InChatJobCardProps) {
  const { allItems, create } = usePipeline();
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const savedItem = allItems.find(item => item.job.id === job.id) ?? null;

  const handleSaveToPipeline = async () => {
    if (savedItem || isSaving) return;

    setSaveError(null);
    setIsSaving(true);
    try {
      await create({ job, stage: 'shortlisted' });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (err: any) {
      setSaveError(err?.message || 'Unable to save role to Tracker. Please retry.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenInTracker = () => {
    if (!savedItem) return;
    Haptics.selectionAsync().catch(() => {});
    router.push(`/jobs?itemId=${encodeURIComponent(savedItem.id)}&tab=cv` as any);
  };

  const handleCardPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (onViewDetail) onViewDetail(job);
  };

  return (
    <View style={styles.cardContainer}>
      {/* Top Header: Logo + Title + View Detail Action */}
      <Pressable
        onPress={handleCardPress}
        style={state => [
          styles.cardHeaderPressable,
          state.pressed && styles.pressedFade,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`View full details for ${job.title} at ${job.company}`}>
        <View style={styles.headerLeft}>
          <CompanyLogo company={job.company} size={38} />
          <View style={styles.titleColumn}>
            <Heading style={styles.jobTitle} numberOfLines={2}>
              {job.title}
            </Heading>
            <View style={styles.companyRow}>
              <Body style={styles.companyName}>{job.company}</Body>
              <View style={styles.locationInline}>
                <MapPin size={11} color="#5A5D54" />
                <Body style={styles.locationText} numberOfLines={1}>
                  {job.location}
                </Body>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.viewDetailIcon} accessibilityElementsHidden>
          <ChevronRight size={16} color="#5A5D54" />
        </View>
      </Pressable>

      {/* Salary & Tags Row */}
      <View style={styles.metaRow}>
        <View style={styles.salaryBadge}>
          <Label style={styles.salaryText}>{job.salary}</Label>
        </View>

        <View style={styles.tagsContainer}>
          {job.tags.slice(0, 2).map((tag, idx) => (
            <BadgeChip key={`${tag}-${idx}`} label={tag} variant="neutral" />
          ))}
        </View>
      </View>

      {saveError ? (
        <View style={styles.errorBanner} accessibilityLiveRegion="polite">
          <Text style={styles.errorBannerText}>{saveError}</Text>
        </View>
      ) : null}

      {/* 1-Tap Action Footer: Save or Open in Tracker */}
      <View style={styles.footerRow}>
        {savedItem ? (
          <Pressable
            onPress={handleOpenInTracker}
            style={state => [
              styles.savedIndicator,
              (state as { hovered?: boolean }).hovered && styles.savedIndicatorHovered,
              state.pressed && styles.pressedFade,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Open ${job.title} in Tracker`}>
            <Check size={14} color="#2F4F00" strokeWidth={2.5} />
            <Label style={styles.savedText}>Open in Tracker</Label>
          </Pressable>
        ) : (
          <Pressable
            onPress={handleSaveToPipeline}
            disabled={isSaving}
            style={state => [
              styles.saveButton,
              isSaving && styles.disabledBtn,
              state.pressed && !isSaving && styles.pressedFade,
            ]}
            accessibilityRole="button"
            accessibilityState={{ busy: isSaving, disabled: isSaving }}
            accessibilityLabel={`Save ${job.title} to Tracker`}>
            <Bookmark size={14} color="#FFFFFF" />
            <Label style={styles.saveButtonText}>
              {isSaving ? 'Saving...' : 'Save to Tracker'}
            </Label>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    ...SurfacePresets.cardInteractive,
    borderRadius: Radius.md,
    padding: 14,
    marginVertical: 6,
    gap: 12,
  },
  cardHeaderPressable: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderRadius: Radius.sm,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  titleColumn: {
    flex: 1,
  },
  jobTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#121212',
    lineHeight: 19,
  },
  companyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 8,
    rowGap: 2,
    marginTop: 2,
    flexWrap: 'wrap',
  },
  companyName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5A5D54',
  },
  locationInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  locationText: {
    fontSize: 11.5,
    color: '#5A5D54',
    flexShrink: 1,
  },
  viewDetailIcon: {
    ...ControlPresets.iconCircle,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  salaryBadge: {
    backgroundColor: '#EFF3E8',
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  salaryText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#121212',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    flexShrink: 1,
  },
  errorBanner: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  errorBannerText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#991B1B',
  },
  footerRow: {
    borderTopWidth: 1,
    borderTopColor: '#F0F3E9',
    paddingTop: 10,
  },
  saveButton: {
    minHeight: 44,
    backgroundColor: '#121212',
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  disabledBtn: {
    opacity: 0.65,
    ...(Platform.OS === 'web' ? ({ cursor: 'not-allowed' } as any) : null),
  },
  saveButtonText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  savedIndicator: {
    minHeight: 44,
    backgroundColor: '#EFF3E8',
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.light.border,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  savedIndicatorHovered: {
    backgroundColor: '#E5ECDA',
    borderColor: Colors.light.borderStrong,
  },
  savedText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#2F4F00',
  },
  pressedFade: {
    opacity: 0.8,
  },
});
