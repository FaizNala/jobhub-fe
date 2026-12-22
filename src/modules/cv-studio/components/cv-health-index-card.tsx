import React from 'react';
import { Platform, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ArrowRight, Bot } from 'lucide-react-native';
import { Colors, Radius } from '@/constants/theme';
import { Body, Display, Label, Text } from '@/components/atoms/typography';
import { CvHealthMetrics } from '../cv.types';

export interface CvHealthIndexCardProps {
  metrics: CvHealthMetrics | null;
  onAuditPress: () => void;
  containerStyle?: StyleProp<ViewStyle>;
}

/** Compact neutral readiness card keeping focus on the CV document itself. */
export const CvHealthIndexCard: React.FC<CvHealthIndexCardProps> = ({
  metrics,
  onAuditPress,
  containerStyle,
}) => {
  if (!metrics) return null;

  const { score, level, completedSections, totalSections, auditItems } = metrics;

  const handleAudit = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onAuditPress();
  };

  const primaryTip =
    auditItems.find((item) => item.type !== 'strength') ?? auditItems[0] ?? null;

  return (
    <View style={[styles.card, containerStyle]}>
      <View style={styles.topRow}>
        <View style={styles.scoreBlock}>
          <Display style={styles.scoreNumber}>{score}</Display>
          <Body style={styles.scoreDenom}>/ 100</Body>
        </View>

        <View style={styles.metaRight}>
          <Label style={styles.levelBadgeText}>{level}</Label>
          <Body style={styles.sectionCount}>
            {completedSections}/{totalSections} complete
          </Body>
        </View>
      </View>

      <View style={styles.progressTrack} accessibilityElementsHidden>
        <View
          style={[
            styles.progressFill,
            { width: `${Math.max(0, Math.min(100, score))}%` },
          ]}
        />
      </View>

      {primaryTip ? (
        <Body style={styles.tipText} numberOfLines={2}>
          <Text style={styles.tipStrong}>{primaryTip.section}:</Text>{' '}
          {primaryTip.message}
        </Body>
      ) : null}

      <Pressable
        onPress={handleAudit}
        style={(state) => [
          styles.auditBtn,
          Platform.OS === 'web' && (state as { hovered?: boolean }).hovered
            ? styles.auditBtnHovered
            : null,
          state.pressed && styles.pressedFade,
          Platform.OS === 'web' && (state as { focused?: boolean }).focused
            ? styles.focusRing
            : null,
          Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Audit CV with Hunter AI"
      >
        <View style={styles.auditBtnLeft}>
          <Bot size={15} color="#121212" strokeWidth={2.2} />
          <Label style={styles.auditBtnLabel}>Audit with Hunter</Label>
        </View>
        <ArrowRight size={14} color="#121212" strokeWidth={2.3} />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.light.card,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.light.border,
    padding: 16,
    gap: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
  },
  scoreBlock: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  scoreNumber: {
    fontSize: 28,
    fontWeight: '800',
    color: '#121212',
    lineHeight: 30,
    fontVariant: ['tabular-nums'],
  },
  scoreDenom: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#6B7065',
  },
  metaRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  levelBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#121212',
    backgroundColor: '#F4F6F0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  sectionCount: {
    fontSize: 11.5,
    color: '#6B7065',
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 5,
    backgroundColor: '#EAEFE2',
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#2E6F00',
    borderRadius: Radius.full,
  },
  tipText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: '#4A4E45',
  },
  tipStrong: {
    fontWeight: '700',
    color: '#121212',
  },
  auditBtn: {
    minHeight: 42,
    backgroundColor: '#B8F23E',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  auditBtnHovered: {
    backgroundColor: '#C5F65D',
  },
  auditBtnLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  auditBtnLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#121212',
  },
  pressedFade: {
    opacity: 0.85,
  },
  focusRing: {
    boxShadow: '0 0 0 2px rgba(18, 18, 18, 0.28)',
  } as any,
});
