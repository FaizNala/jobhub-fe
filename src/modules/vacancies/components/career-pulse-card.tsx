import React from 'react';
import { Platform, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Bot, Briefcase, Calendar, ChevronRight } from 'lucide-react-native';
import { Colors, Radius, SurfacePresets } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { DisplayText, Label, Text } from '@/components/atoms/typography';

interface CareerPulseCardProps {
  hasScheduledInterview?: boolean;
  nextInterviewCompany?: string;
  nextInterviewStage?: string;
  nextInterviewTime?: string;
  hunterDiscoveredCount?: number;
  shortlistedCount?: number;
  appliedCount?: number;
  offerCount?: number;
  totalTrackedCount?: number;
  containerStyle?: StyleProp<ViewStyle>;
}

function buildActivePipelineSummary(
  shortlistedCount: number,
  appliedCount: number,
  offerCount: number,
  totalTrackedCount: number,
): string {
  const parts: string[] = [];
  if (offerCount > 0) parts.push(`${offerCount} ${offerCount === 1 ? 'offer' : 'offers'}`);
  if (appliedCount > 0) parts.push(`${appliedCount} applied`);
  if (shortlistedCount > 0) parts.push(`${shortlistedCount} shortlisted`);
  if (parts.length > 0) return parts.join(' · ');
  return `${totalTrackedCount} tracked ${totalTrackedCount === 1 ? 'role' : 'roles'}`;
}

export function CareerPulseCard({
  hasScheduledInterview = false,
  nextInterviewCompany,
  nextInterviewStage,
  nextInterviewTime,
  hunterDiscoveredCount = 0,
  shortlistedCount = 0,
  appliedCount = 0,
  offerCount = 0,
  totalTrackedCount = 0,
  containerStyle,
}: CareerPulseCardProps) {
  const { isTabletUp } = useResponsive();
  const showInterview = hasScheduledInterview && Boolean(nextInterviewCompany);
  const hasTrackedRoles = totalTrackedCount > 0;

  const handleOpenTracker = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push((showInterview ? '/jobs?stage=interviewing' : '/jobs') as any);
  };

  const handleOpenSecondary = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push((hunterDiscoveredCount > 0 ? '/jobs?stage=scouted' : '/agent') as any);
  };

  const primaryTypeLabel = showInterview ? 'Interview Loop' : 'Active Pipeline';
  const primaryHeadline = showInterview
    ? `${nextInterviewStage || 'Active Interview'} · ${nextInterviewCompany}`
    : hasTrackedRoles
      ? buildActivePipelineSummary(shortlistedCount, appliedCount, offerCount, totalTrackedCount)
      : 'No tracked roles yet';

  const primarySub = showInterview
    ? nextInterviewTime || 'Interview loop active'
    : hasTrackedRoles
      ? 'Review saved roles, tailor CVs, or log updates'
      : 'Save roles from Match Deck or Explore to start tracking';

  const secondaryTypeLabel = hunterDiscoveredCount > 0 ? 'Hunter Queue' : 'Hunter AI';
  const secondaryHeadline =
    hunterDiscoveredCount > 0
      ? `${hunterDiscoveredCount} scouted ${hunterDiscoveredCount === 1 ? 'role' : 'roles'} to review`
      : 'Prep interviews or refine applications';

  const secondarySub =
    hunterDiscoveredCount > 0
      ? 'Review scouted matches in Application Tracker'
      : 'Scout roles, practice interviews, or review your CV';

  return (
    <View style={[styles.container, containerStyle]}>
      <View
        style={[
          styles.card,
          isTabletUp && styles.cardFlatDesktop,
          containerStyle ? styles.cardStretch : null,
        ]}>
        <View style={styles.headerRow}>
          <Label style={styles.headerLabel}>Application Tracker</Label>
          {totalTrackedCount > 0 ? (
            <Text style={styles.headerSub}>{totalTrackedCount} tracked</Text>
          ) : null}
        </View>

        {/* Row 1: Interview Loop or Active Pipeline Summary */}
        <Pressable
          onPress={handleOpenTracker}
          style={state => [
            styles.actionRow,
            process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
              ? styles.actionRowHover
              : null,
            state.pressed && styles.pressedFade,
          ]}
          accessibilityRole="button"
          accessibilityLabel={
            showInterview ? 'View interview schedule in Tracker' : 'Open Application Tracker'
          }>
          <View style={[styles.iconCircle, showInterview && styles.interviewIconCircle]}>
            {showInterview ? (
              <Calendar size={18} color="#2F4F00" strokeWidth={2.2} />
            ) : (
              <Briefcase size={18} color="#121212" strokeWidth={2.2} />
            )}
          </View>

          <View style={styles.infoCol}>
            <View style={styles.labelRow}>
              <Text style={styles.rowTypeLabel}>{primaryTypeLabel}</Text>
              {showInterview ? <View style={styles.activeDot} /> : null}
            </View>
            <DisplayText style={styles.mainTitle}>{primaryHeadline}</DisplayText>
            <Text style={styles.subText}>{primarySub}</Text>
          </View>

          <ChevronRight size={16} color="#5A5D54" />
        </Pressable>

        <View style={styles.divider} />

        {/* Row 2: Scouted Queue or Hunter AI */}
        <Pressable
          onPress={handleOpenSecondary}
          style={state => [
            styles.actionRow,
            process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
              ? styles.actionRowHover
              : null,
            state.pressed && styles.pressedFade,
          ]}
          accessibilityRole="button"
          accessibilityLabel={
            hunterDiscoveredCount > 0
              ? 'Review scouted roles in Application Tracker'
              : 'Open Hunter AI'
          }>
          <View style={styles.iconCircle}>
            <Bot size={18} color="#121212" strokeWidth={2.2} />
          </View>

          <View style={styles.infoCol}>
            <View style={styles.labelRow}>
              <Text style={styles.rowTypeLabel}>{secondaryTypeLabel}</Text>
            </View>
            <DisplayText style={styles.mainTitle}>{secondaryHeadline}</DisplayText>
            <Text style={styles.subText}>{secondarySub}</Text>
          </View>

          <ChevronRight size={16} color="#5A5D54" />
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
    ...SurfacePresets.cardStatic,
    borderRadius: Radius.md,
    padding: 16,
    gap: 12,
  },
  cardFlatDesktop: {
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    boxShadow: 'none',
  },
  cardStretch: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: -0.1,
  },
  headerSub: {
    fontSize: 11,
    fontWeight: '600',
    color: '#5A5D54',
    fontVariant: ['tabular-nums'],
  },
  actionRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 6,
    paddingVertical: 6,
    marginHorizontal: -6,
    borderRadius: 10,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  actionRowHover: {
    backgroundColor: Colors.light.background,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: '#F4F6F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  interviewIconCircle: {
    backgroundColor: '#EFFCD3',
  },
  infoCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowTypeLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#5A5D54',
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#2F4F00',
  },
  mainTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#121212',
  },
  subText: {
    fontSize: 11.5,
    color: '#5A5D54',
    lineHeight: 16,
  },
  divider: {
    height: 1,
    backgroundColor: '#F0F3EA',
  },
  pressedFade: {
    opacity: 0.78,
  },
});
