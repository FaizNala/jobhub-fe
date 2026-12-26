import React, { useState } from 'react';
import { Platform, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Colors, Radius, Shadows, SurfacePresets } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { Heading, Body, Label, Text } from '@/components/atoms/typography';
import { BadgeChip } from '@/components/atoms/badge-chip';
import { CompanyLogo } from '@/components/atoms/company-logo';
import { Job } from '../vacancies.types';

interface BentoJobCardProps {
  job: Job;
  onPress: (job: Job) => void;
  variant?: 'card' | 'row';
  selected?: boolean;
  trackedStage?: string;
  showMatchedCvTitle?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function BentoJobCard({
  job,
  onPress,
  variant = 'card',
  selected = false,
  trackedStage,
  showMatchedCvTitle = false,
  style,
}: BentoJobCardProps) {
  const { isTabletUp } = useResponsive();
  const [isFocusVisible, setIsFocusVisible] = useState(false);
  const scale = useSharedValue(1);
  const isRow = variant === 'row';
  const isDarkHero = !isRow && Boolean(job.isFeatured);
  const hasDisclosedSalary = /\d/.test(job.salary);
  const matchScore = job.matchMeta?.score;
  const hasMatchScore = typeof matchScore === 'number' && matchScore > 0;
  const isStrongMatch = hasMatchScore && matchScore >= 75;
  const matchLabel = hasMatchScore
    ? showMatchedCvTitle && job.matchMeta?.matchedCvTitle && !job.matchMeta.isFallback
      ? `${matchScore}% · ${job.matchMeta.matchedCvTitle}`
      : `${matchScore}% fit`
    : null;
  const isAppliedStage = trackedStage === 'Applied';

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.set(withSpring(0.985, { damping: 16, stiffness: 320 }));
  };

  const handlePressOut = () => {
    scale.set(withSpring(1, { damping: 16, stiffness: 320 }));
  };

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress(job);
  };

  return (
    <Animated.View
      style={[
        animatedStyle,
        styles.outerWrapper,
        !isRow && isTabletUp && styles.outerStretch,
        style,
      ]}>
      <Pressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={handlePress}
        onFocus={event => {
          if (Platform.OS === 'web') {
            const target = event.target as unknown as { matches?: (selector: string) => boolean };
            setIsFocusVisible(Boolean(target?.matches?.(':focus-visible')));
          }
        }}
        onBlur={() => setIsFocusVisible(false)}
        accessibilityRole="button"
        accessibilityState={isRow ? { selected } : undefined}
        accessibilityLabel={`${job.title} at ${job.company}`}
        style={state => [
          styles.cardBase,
          isRow
            ? styles.cardRow
            : isTabletUp
              ? styles.cardGridDesktop
              : styles.cardMobile,
          isDarkHero
            ? styles.cardHero
            : isRow && selected
              ? styles.cardRowSelected
              : isTabletUp || isRow
                ? styles.cardFlatDesktop
                : styles.cardLight,
          process.env.EXPO_OS === 'web' &&
          !isDarkHero &&
          !selected &&
          (state as { hovered?: boolean }).hovered
            ? styles.webCardHover
            : null,
          Platform.OS === 'web' ? styles.webNoDefaultOutline : null,
          Platform.OS === 'web' && isFocusVisible
            ? isDarkHero
              ? styles.webDarkFocusRing
              : styles.webFocusRing
            : null,
          Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
        ]}>
        {/* Header row: Monogram Logo + Role Title & Company */}
        <View style={styles.headerRow}>
          <View style={[styles.companyInfo, isRow && styles.companyInfoTop]}>
            <CompanyLogo company={job.company} size={isRow ? 38 : 42} />
            <View style={styles.companyTextCol}>
              <Heading
                style={[
                  styles.jobTitle,
                  isRow && styles.jobTitleCompact,
                  !isRow && isTabletUp && styles.jobTitleGrid,
                  isDarkHero && styles.textWhite,
                ]}
                numberOfLines={2}>
                {job.title}
              </Heading>
              <Label
                style={[
                  styles.companyName,
                  isRow && styles.companyNameCompact,
                  isDarkHero && styles.textMuted,
                ]}
                numberOfLines={1}>
                {job.company}
              </Label>
              <Body style={[styles.locationText, isDarkHero && styles.textMuted]} numberOfLines={1}>
                {job.location} · {job.workplaceType}
              </Body>
            </View>
          </View>
        </View>

        {/* Bottom chip row: single calm accent per card */}
        <View style={styles.bottomRow}>
          {hasDisclosedSalary && !isDarkHero ? (
            <View style={styles.disclosedSalaryChip}>
              <Text numberOfLines={1} style={styles.disclosedSalaryText}>
                {job.salary}
              </Text>
            </View>
          ) : (
            <BadgeChip
              label={job.salary}
              variant={isDarkHero ? 'dark' : 'neutral'}
              style={isDarkHero ? styles.darkChipBg : undefined}
            />
          )}

          <BadgeChip
            label={job.employmentType}
            variant={isDarkHero ? 'dark' : 'neutral'}
            style={isDarkHero ? styles.darkChipBg : undefined}
          />

          {matchLabel ? (
            isStrongMatch && !isDarkHero ? (
              <View style={styles.strongFitChip}>
                <Text numberOfLines={1} style={styles.strongFitText}>
                  {matchLabel}
                </Text>
              </View>
            ) : (
              <BadgeChip
                label={matchLabel}
                variant={isDarkHero ? 'dark' : 'outline'}
                style={isDarkHero ? styles.darkChipBg : undefined}
              />
            )
          ) : !isRow && job.tags[0] ? (
            <BadgeChip
              label={job.tags[0]}
              variant={isDarkHero ? 'dark' : 'neutral'}
              style={isDarkHero ? styles.darkChipBg : undefined}
            />
          ) : null}

          {trackedStage ? (
            isDarkHero ? (
              <BadgeChip
                label={trackedStage}
                variant="dark"
                style={styles.trackedChipDark}
              />
            ) : (
              <View style={[styles.trackedChip, isAppliedStage && styles.trackedChipApplied]}>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.trackedChipText,
                    isAppliedStage && styles.trackedChipTextApplied,
                  ]}>
                  {trackedStage}
                </Text>
              </View>
            )
          ) : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  outerWrapper: {
    alignSelf: 'stretch',
    minWidth: 0,
  },
  outerStretch: {
    height: '100%',
  },
  cardBase: {
    minWidth: 0,
    overflow: 'hidden',
    borderCurve: 'continuous',
    justifyContent: 'space-between',
  },
  cardMobile: {
    borderRadius: Radius.lg,
    padding: 18,
    gap: 14,
  },
  cardGridDesktop: {
    height: '100%',
    borderRadius: Radius.lg,
    padding: 16,
    gap: 14,
  },
  cardRow: {
    borderRadius: Radius.md,
    padding: 14,
    gap: 10,
  },
  cardLight: {
    ...SurfacePresets.cardInteractive,
  },
  cardFlatDesktop: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  cardRowSelected: {
    backgroundColor: '#F7FBE9',
    borderWidth: 1.5,
    borderColor: '#121212',
  },
  cardHero: {
    ...SurfacePresets.heroDark,
    boxShadow: Shadows.overlay,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  companyInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  companyInfoTop: {
    alignItems: 'flex-start',
    gap: 10,
  },
  companyTextCol: {
    flex: 1,
    minWidth: 0,
  },
  companyName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5A5D54',
    marginTop: 2,
  },
  companyNameCompact: {
    fontSize: 12.5,
  },
  locationText: {
    fontSize: 12,
    color: '#5A5D54',
    marginTop: 1,
  },
  jobTitle: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '800',
    letterSpacing: -0.35,
    color: '#121212',
  },
  jobTitleGrid: {
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: -0.3,
  },
  jobTitleCompact: {
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.25,
  },
  bottomRow: {
    minWidth: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  darkChipBg: {
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  disclosedSalaryChip: {
    backgroundColor: '#F4F6F0',
    borderWidth: 1,
    borderColor: '#DCE2D3',
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    maxWidth: '100%',
  },
  disclosedSalaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#121212',
    letterSpacing: -0.1,
  },
  strongFitChip: {
    backgroundColor: '#EFFCD3',
    borderWidth: 1,
    borderColor: '#C5E88B',
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    maxWidth: '100%',
  },
  strongFitText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2F4F00',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.1,
  },
  trackedChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#8E9487',
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    maxWidth: '100%',
  },
  trackedChipApplied: {
    backgroundColor: '#121212',
    borderColor: '#121212',
  },
  trackedChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#121212',
  },
  trackedChipTextApplied: {
    color: '#FFFFFF',
  },
  trackedChipDark: {
    backgroundColor: 'rgba(184,242,62,0.18)',
    borderColor: '#B8F23E',
  },
  textWhite: {
    color: '#FFFFFF',
  },
  textMuted: {
    color: '#A0A49B',
  },
  webCardHover: {
    backgroundColor: '#FAFBF7',
    borderColor: Colors.light.borderStrong,
  },
  webNoDefaultOutline: {
    outlineStyle: 'none',
  } as any,
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 1,
  } as any,
  webDarkFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#B8F23E',
    outlineOffset: 1,
  } as any,
});
