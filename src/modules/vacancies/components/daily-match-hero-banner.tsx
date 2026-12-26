import React from 'react';
import { Platform, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ArrowRight } from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';
import { Radius, SurfacePresets } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { Heading, Text } from '@/components/atoms/typography';
import { CompanyLogo } from '@/components/atoms/company-logo';
import { CandidateProfile } from '@/modules/cv-studio/cv.types';
import { Job } from '../vacancies.types';
import { resolveDailyMatchHeroState } from '../vacancies.utils';

interface DailyMatchHeroBannerProps {
  onOpenDeck: () => void;
  onInspectTopJob?: () => void;
  onNavigateAction?: (route: '/setup-profile' | '/agent' | '/explore') => void;
  topJob?: Job;
  profile?: CandidateProfile | null;
  count?: number;
  topScore?: number;
  scoreLabel?: 'FIT' | 'ATS';
  quotaReached?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}

function HeroDarkScoreRing({
  score,
  label = 'FIT',
  isLowMatch = false,
}: {
  score: number;
  label?: 'FIT' | 'ATS';
  isLowMatch?: boolean;
}) {
  const size = 46;
  const strokeWidth = 3.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(Math.max(score, 0), 100);
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  const trackFill = isLowMatch ? 'rgba(255, 255, 255, 0.04)' : 'rgba(184, 242, 62, 0.08)';
  const strokeColor = isLowMatch ? '#A0A49B' : '#B8F23E';

  return (
    <View style={styles.scoreGaugeWrapper}>
      <View style={styles.gaugeSizeBox}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="rgba(255, 255, 255, 0.14)"
            strokeWidth={strokeWidth}
            fill={trackFill}
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="none"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        </Svg>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <View style={styles.gaugeCenterLabel}>
            <Text style={[styles.gaugeScoreText, isLowMatch && styles.gaugeTextNeutral]}>
              {score}%
            </Text>
          </View>
        </View>
      </View>
      <Text style={[styles.gaugeSublabel, isLowMatch && styles.gaugeTextNeutral]}>{label}</Text>
    </View>
  );
}

export function DailyMatchHeroBanner({
  onOpenDeck,
  onInspectTopJob,
  onNavigateAction,
  topJob,
  profile,
  count = 0,
  topScore,
  scoreLabel = 'FIT',
  quotaReached = false,
  containerStyle,
}: DailyMatchHeroBannerProps) {
  const { isTabletUp } = useResponsive();
  const hero = resolveDailyMatchHeroState(topJob, profile, count, quotaReached, topScore);
  const isLowMatch = Boolean(hero.isLowMatch);
  const companyName = topJob?.company || 'Verified Employer';
  const salaryLabel = hero.mode === 'curated' ? topJob?.salary : undefined;
  const hasNumericSalary = Boolean(salaryLabel && /\d/.test(salaryLabel));

  const handlePrimaryPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (hero.mode === 'curated') {
      onOpenDeck();
      return;
    }
    if (hero.ctaRoute && onNavigateAction) {
      onNavigateAction(hero.ctaRoute);
      return;
    }
    onOpenDeck();
  };

  const handleInspect = () => {
    if (!onInspectTopJob || hero.mode !== 'curated') return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onInspectTopJob();
  };

  const heroPreviewContent =
    hero.mode === 'curated' ? (
      <>
        {/* Role Title + Company/Location + Score Gauge */}
        <View style={styles.jobHeaderGroup}>
          <View style={styles.titleInfoCol}>
            <Heading style={styles.roleTitle} numberOfLines={2}>
              {hero.title}
            </Heading>
            <View style={styles.companyRow}>
              <View style={styles.companyBrandPair}>
                <CompanyLogo company={companyName} size={22} />
                <Text style={styles.companyText}>{companyName}</Text>
              </View>
              <Text style={styles.locationText}>{hero.subtitle}</Text>
            </View>
          </View>

          {typeof topScore === 'number' ? (
            <HeroDarkScoreRing score={topScore} label={scoreLabel} isLowMatch={isLowMatch} />
          ) : null}
        </View>

        {/* Salary & Top Skill Tags */}
        {salaryLabel || hero.tags.length > 0 ? (
          <View style={styles.badgesRow}>
            {salaryLabel ? (
              <View style={hasNumericSalary ? styles.salaryPill : styles.tagPill}>
                <Text style={hasNumericSalary ? styles.salaryText : styles.tagText}>
                  {salaryLabel}
                </Text>
              </View>
            ) : null}
            {hero.tags.map((tag, idx) => (
              <View key={`${tag}-${idx}`} style={styles.tagPill}>
                <Text style={styles.tagText}>{tag}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </>
    ) : (
      <View style={styles.onboardingContent}>
        <Heading style={styles.roleTitle} numberOfLines={2}>
          {hero.title}
        </Heading>
        <Text style={styles.onboardingSubtitle}>{hero.subtitle}</Text>
      </View>
    );

  return (
    <View style={[styles.container, containerStyle]}>
      <View style={[styles.card, isTabletUp && styles.cardWide]}>
        {/* Top Meta Header */}
        <View style={styles.topHeaderRow}>
          {hero.mode === 'curated' ? (
            <View style={[styles.badge, isLowMatch && styles.badgeNeutral]}>
              <Text style={[styles.badgeText, isLowMatch && styles.badgeTextNeutral]}>
                {hero.badgeLabel}
              </Text>
            </View>
          ) : (
            <Text style={styles.quietEyebrow}>{hero.badgeLabel}</Text>
          )}

          {hero.mode === 'curated' ? (
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{hero.statusPill}</Text>
            </View>
          ) : hero.statusPill ? (
            <Text style={styles.quietStatusText}>{hero.statusPill}</Text>
          ) : null}
        </View>

        {onInspectTopJob && topJob ? (
          <Pressable
            onPress={handleInspect}
            style={state => [
              styles.inspectArea,
              process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                ? styles.webInspectHover
                : null,
              state.pressed && styles.pressedFade,
            ]}
            accessibilityRole="button"
            accessibilityLabel={`Inspect details for ${hero.title} at ${companyName}`}>
            {heroPreviewContent}
          </Pressable>
        ) : (
          heroPreviewContent
        )}

        {/* Primary CTA */}
        <Pressable
          onPress={handlePrimaryPress}
          style={state => [
            styles.actionBtn,
            isTabletUp && styles.actionBtnWide,
            process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
              ? styles.webActionHover
              : null,
            state.pressed && styles.pressedFade,
          ]}
          accessibilityRole="button"
          accessibilityLabel={
            hero.mode === 'curated'
              ? `Review Daily Match Deck with ${count} curated opportunities`
              : hero.ctaLabel
          }>
          <Text style={styles.actionBtnText}>{hero.ctaLabel}</Text>
          <View style={styles.actionBtnCircle} accessibilityElementsHidden>
            <ArrowRight size={14} color="#121212" strokeWidth={2.4} />
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
  },
  card: {
    ...SurfacePresets.heroDark,
    borderRadius: Radius.lg,
    padding: 18,
    gap: 12,
  },
  cardWide: {
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    padding: 20,
    gap: 14,
  },
  topHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#B8F23E',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  badgeNeutral: {
    backgroundColor: '#1C1E1A',
    borderWidth: 1,
    borderColor: '#2A2D26',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: 0.4,
  },
  badgeTextNeutral: {
    color: '#D1D5DB',
  },
  countBadge: {
    backgroundColor: '#1C1E1A',
    borderWidth: 1,
    borderColor: '#2A2D26',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  quietEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    color: '#A0A49B',
    letterSpacing: 0.8,
  },
  quietStatusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#A0A49B',
  },
  onboardingContent: {
    gap: 6,
    paddingVertical: 4,
  },
  onboardingSubtitle: {
    fontSize: 13,
    color: '#D1D5DB',
    lineHeight: 19,
  },
  countBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#D1D5DB',
    letterSpacing: 0.4,
  },
  inspectArea: {
    gap: 12,
    borderRadius: Radius.sm,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  jobHeaderGroup: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  titleInfoCol: {
    flex: 1,
    gap: 4,
  },
  roleTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.4,
    lineHeight: 23,
  },
  companyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: 8,
    rowGap: 2,
    flexWrap: 'wrap',
  },
  companyBrandPair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  companyText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  locationText: {
    fontSize: 12,
    color: '#D1D5DB',
    fontWeight: '500',
  },
  scoreGaugeWrapper: {
    alignItems: 'center',
    gap: 2,
    marginTop: 2,
  },
  gaugeSizeBox: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaugeCenterLabel: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gaugeScoreText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#B8F23E',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  gaugeSublabel: {
    fontSize: 8.5,
    fontWeight: '800',
    color: '#B8F23E',
    letterSpacing: 0.5,
  },
  gaugeTextNeutral: {
    color: '#E5E7EB',
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexWrap: 'wrap',
  },
  salaryPill: {
    backgroundColor: '#1C1E1A',
    borderWidth: 1,
    borderColor: '#365314',
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: Radius.full,
  },
  salaryText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#B8F23E',
  },
  tagPill: {
    backgroundColor: '#1C1E1A',
    borderWidth: 1,
    borderColor: '#2A2D26',
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: Radius.full,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#D1D5DB',
  },
  actionBtn: {
    minHeight: 48,
    backgroundColor: '#B8F23E',
    borderRadius: Radius.full,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingLeft: 18,
    paddingRight: 10,
    marginTop: 2,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  actionBtnWide: {
    alignSelf: 'flex-start',
    minHeight: 44,
    borderRadius: Radius.full,
    gap: 12,
    paddingLeft: 18,
    paddingRight: 10,
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: 0.3,
  },
  actionBtnCircle: {
    width: 30,
    height: 30,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  webInspectHover: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  webActionHover: {
    backgroundColor: '#C5F65D',
  },
  pressedFade: {
    opacity: 0.82,
  },
});
