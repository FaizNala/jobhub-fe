import React from 'react';
import { Platform, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { FileCheck } from 'lucide-react-native';
import { Colors, ControlPresets, Radius, SurfacePresets } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { DisplayText, Label, Text } from '@/components/atoms/typography';

interface DossierReadinessCardProps {
  candidateName?: string;
  primaryCvTitle?: string;
  baseCvCount?: number;
  tailoredCvCount?: number;
  latestAuditScore?: number;
  latestAuditTier?: 'standard' | 'deep';
  completedSections?: number;
  totalSections?: number;
  summaryText?: string;
  containerStyle?: StyleProp<ViewStyle>;
}

function buildLibrarySummary(
  baseCvCount: number,
  tailoredCvCount: number,
  fallback?: string,
): string {
  if (baseCvCount > 0 || tailoredCvCount > 0) {
    if (tailoredCvCount === 0) {
      return `${baseCvCount} Role ${baseCvCount === 1 ? 'CV' : 'CVs'} ready for tailoring`;
    }
    const basePart = `${baseCvCount} Role ${baseCvCount === 1 ? 'CV' : 'CVs'}`;
    const tailoredPart = `${tailoredCvCount} Tailored ${tailoredCvCount === 1 ? 'CV' : 'CVs'}`;
    return baseCvCount > 0 ? `${basePart} · ${tailoredPart}` : tailoredPart;
  }
  return fallback || 'Build your Role CV and tailor copies for specific roles.';
}

export function DossierReadinessCard({
  candidateName,
  primaryCvTitle,
  baseCvCount = 0,
  tailoredCvCount = 0,
  latestAuditScore,
  latestAuditTier,
  completedSections,
  totalSections,
  summaryText,
  containerStyle,
}: DossierReadinessCardProps) {
  const { isTabletUp } = useResponsive();
  const handleOpenCv = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push('/cv');
  };

  const hasAuditScore = typeof latestAuditScore === 'number';
  const hasChecks =
    typeof completedSections === 'number' && typeof totalSections === 'number';

  const statusPillLabel = hasAuditScore
    ? `${latestAuditTier === 'deep' ? 'Deep Audit' : 'CV Audit'} ${Math.round(latestAuditScore)}/100`
    : hasChecks
      ? `${completedSections}/${totalSections} checks`
      : null;

  const headline = primaryCvTitle || candidateName || 'Primary Role CV';
  const subtitle = buildLibrarySummary(baseCvCount, tailoredCvCount, summaryText);

  return (
    <View style={[styles.container, containerStyle]}>
      <View
        style={[
          styles.card,
          isTabletUp && styles.cardFlatDesktop,
          containerStyle ? styles.cardStretch : null,
        ]}>
        <View style={styles.headerRow}>
          <Label style={styles.headerLabel}>CV Studio</Label>
          {statusPillLabel ? (
            <View style={hasAuditScore ? styles.auditPill : styles.checksPill}>
              <Text style={hasAuditScore ? styles.auditPillText : styles.checksPillText}>
                {statusPillLabel}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.topRow}>
          <View style={styles.iconCircle}>
            <FileCheck size={19} color="#2F4F00" strokeWidth={2.2} />
          </View>

          <View style={styles.headerInfo}>
            <DisplayText style={styles.title} numberOfLines={1}>
              {headline}
            </DisplayText>
            <Text style={styles.subtitle}>{subtitle}</Text>
          </View>
        </View>

        <Pressable
          onPress={handleOpenCv}
          style={state => [
            styles.actionBtn,
            isTabletUp && styles.actionBtnWide,
            process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
              ? styles.actionBtnHover
              : null,
            state.pressed && styles.pressedFade,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Open CV Studio">
          <Text style={styles.actionBtnText}>Open CV Studio</Text>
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
    justifyContent: 'space-between',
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
  auditPill: {
    backgroundColor: '#EFFCD3',
    borderRadius: Radius.full,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  auditPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2F4F00',
    fontVariant: ['tabular-nums'],
  },
  checksPill: {
    backgroundColor: '#F4F6F0',
    borderRadius: Radius.full,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  checksPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#5A5D54',
    fontVariant: ['tabular-nums'],
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: '#EFFCD3',
    borderWidth: 1,
    borderColor: '#C5E88B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 11.5,
    color: '#5A5D54',
    lineHeight: 16,
  },
  actionBtn: {
    ...ControlPresets.secondaryOutline,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginTop: 2,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  actionBtnWide: {
    alignSelf: 'flex-start',
    borderRadius: Radius.full,
    borderCurve: 'continuous',
    paddingHorizontal: 16,
  },
  actionBtnHover: {
    backgroundColor: Colors.light.background,
    borderColor: Colors.light.borderStrong,
  },
  actionBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#121212',
  },
  pressedFade: {
    opacity: 0.78,
  },
});
