import React from 'react';
import { Platform, Pressable, ScrollView, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Colors, ControlPresets, Radius } from '@/constants/theme';
import { Text } from '@/components/atoms/typography';
import { PipelineStage } from '../pipeline.types';

interface StageOption {
  id: PipelineStage | 'all';
  label: string;
}

const STAGE_OPTIONS: StageOption[] = [
  { id: 'all', label: 'All Jobs' },
  { id: 'shortlisted', label: 'Shortlist' },
  { id: 'applied', label: 'Applied' },
  { id: 'interviewing', label: 'Interview' },
  { id: 'offered', label: 'Offer' },
  { id: 'scouted', label: 'Scouted' },
];

interface PipelineStageTabsProps {
  selectedStage: PipelineStage | 'all';
  onSelectStage: (stage: PipelineStage | 'all') => void;
  counts: Record<string, number>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  compact?: boolean;
}

export function PipelineStageTabs({
  selectedStage,
  onSelectStage,
  counts,
  contentContainerStyle,
  compact = false,
}: PipelineStageTabsProps) {
  const handleSelect = (stage: PipelineStage | 'all') => {
    Haptics.selectionAsync().catch(() => {});
    onSelectStage(stage);
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.container, contentContainerStyle]}>
      {STAGE_OPTIONS.map(tab => {
        const isSelected = selectedStage === tab.id;
        const count = counts[tab.id] ?? 0;

        return (
          <Pressable
            key={tab.id}
            onPress={() => handleSelect(tab.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${tab.label}, ${count} roles`}
            style={state => [
              styles.pill,
              compact && styles.pillCompact,
              compact && process.env.EXPO_OS === 'web' && styles.pillCompactWeb,
              isSelected ? styles.pillSelected : styles.pillDefault,
              process.env.EXPO_OS === 'web' &&
              !isSelected &&
              (state as { hovered?: boolean }).hovered
                ? styles.pillHovered
                : null,
              state.pressed && styles.pillPressed,
              Platform.OS === 'web' && (state as { focused?: boolean }).focused
                ? styles.webFocusRing
                : null,
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
            ]}>
            <Text style={[styles.pillText, isSelected ? styles.textSelected : styles.textDefault]}>
              {tab.label}
            </Text>
            <View style={[styles.badge, isSelected ? styles.badgeSelected : styles.badgeDefault]}>
              <Text style={[styles.badgeText, isSelected ? styles.badgeTextSelected : styles.badgeTextDefault]}>
                {count}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    ...(Platform.OS === "web"
      ? ({
          display: "flex",
          overflowX: "auto",
          overflowY: "hidden",
          scrollBehavior: "smooth",
          WebkitOverflowScrolling: "touch",
          scrollbarWidth: "none",
          msOverflowStyle: "none",
        } as any)
      : {}),
  },
  pill: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.full,
    borderCurve: "continuous",
    borderWidth: 1,
    flexShrink: 0,
    ...(Platform.OS === "web" ? ({ whiteSpace: "nowrap" } as any) : {}),
  },
  pillCompact: {
    borderRadius: Radius.full,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  pillCompactWeb: {
    minHeight: 38,
  },
  pillDefault: {
    ...ControlPresets.tabDefault,
  },
  pillHovered: {
    backgroundColor: "#F4F6F0",
    borderColor: Colors.light.borderStrong,
  },
  pillSelected: {
    ...ControlPresets.selectableActiveLime,
  },
  pillPressed: {
    opacity: 0.85,
  },
  pillText: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  textDefault: {
    color: Colors.light.text,
  },
  textSelected: {
    color: "#121212",
  },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeDefault: {
    backgroundColor: "#EFF3E8",
  },
  badgeSelected: {
    backgroundColor: "#121212",
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  badgeTextDefault: {
    color: "#5A5D54",
  },
  badgeTextSelected: {
    color: Colors.light.primary,
  },
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: "solid",
    outlineColor: "#121212",
    outlineOffset: 2,
  } as any,
});
