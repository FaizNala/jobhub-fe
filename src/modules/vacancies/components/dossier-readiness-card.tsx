import React from 'react';
import { Platform, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { ArrowRight, FileCheck } from 'lucide-react-native';
import { Colors, ControlPresets, Radius, SurfacePresets } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { DisplayText, Text } from '@/components/atoms/typography';

interface DossierReadinessCardProps {
  candidateName?: string;
  completedSections?: number;
  totalSections?: number;
  summaryText?: string;
  containerStyle?: StyleProp<ViewStyle>;
}

export function DossierReadinessCard({
  candidateName,
  completedSections,
  totalSections,
  summaryText,
  containerStyle,
}: DossierReadinessCardProps) {
  const { isTabletUp } = useResponsive();
  const handleOpenCv = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push('/cv?view=preview' as any);
  };

  const headline =
    candidateName &&
    typeof completedSections === 'number' &&
    typeof totalSections === 'number'
      ? `${candidateName} · ${completedSections}/${totalSections} Sections Ready`
      : candidateName
        ? `${candidateName} · Career Dossier`
        : 'Master Career Dossier';

  const subtitle =
    summaryText ||
    'Master resume formatted for ATS readability across target roles. Open CV Studio to review or export.';

  return (
    <View style={[styles.container, containerStyle]}>
      <View
        style={[
          styles.card,
          isTabletUp && styles.cardFlatDesktop,
          containerStyle ? styles.cardStretch : null,
        ]}>
        <View style={styles.topRow}>
          <View style={styles.iconCircle}>
            <FileCheck size={19} color="#15803D" strokeWidth={2.2} />
          </View>

          <View style={styles.headerInfo}>
            <Text style={styles.categoryLabel}>RESUME & DOSSIER</Text>
            <DisplayText style={styles.title}>{headline}</DisplayText>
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
            Platform.OS === 'web' && (state as { focused?: boolean }).focused
              ? styles.webFocusRing
              : null,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Open CV Studio and export PDF">
          <Text style={styles.actionBtnText}>Open CV Studio & Export PDF</Text>
          <ArrowRight size={14} color="#121212" strokeWidth={2.4} />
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
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: '#F4FDE8',
    borderWidth: 1,
    borderColor: '#C5E88B',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  headerInfo: {
    flex: 1,
    gap: 3,
  },
  categoryLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#5A5D54',
    letterSpacing: 0.4,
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
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginTop: 2,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  actionBtnWide: {
    alignSelf: 'flex-start',
    borderRadius: Radius.full,
    borderCurve: 'continuous',
    gap: 10,
    paddingHorizontal: 16,
  },
  actionBtnHover: {
    backgroundColor: Colors.light.background,
    borderColor: Colors.light.borderStrong,
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#121212',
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
