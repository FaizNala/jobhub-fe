import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Colors, ControlPresets, Radius } from '@/constants/theme';
import { Text } from '@/components/atoms/typography';
import { JobCategory } from '../vacancies.types';

interface FilterOption {
  id: JobCategory;
  label: string;
}

const FILTER_OPTIONS: FilterOption[] = [
  { id: 'all', label: 'All Jobs' },
  { id: 'remote', label: 'Remote' },
  { id: 'tech', label: 'Tech' },
  { id: 'product', label: 'Product' },
  { id: 'design', label: 'Design' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'sales', label: 'Sales' },
  { id: 'finance', label: 'Finance' },
  { id: 'operations', label: 'Operations' },
  { id: 'general', label: 'Other' },
];

interface FilterPillBarProps {
  selectedCategory: JobCategory;
  onSelectCategory: (category: JobCategory) => void;
  contentContainerStyle?: StyleProp<ViewStyle>;
  compact?: boolean;
  wrap?: boolean;
}

export function FilterPillBar({
  selectedCategory,
  onSelectCategory,
  contentContainerStyle,
  compact = false,
  wrap = false,
}: FilterPillBarProps) {
  const [focusedCategory, setFocusedCategory] = useState<JobCategory | null>(null);

  const handleSelect = (category: JobCategory) => {
    Haptics.selectionAsync().catch(() => {});
    onSelectCategory(category);
  };

  const pills = FILTER_OPTIONS.map(option => {
    const isSelected = selectedCategory === option.id;
    return (
      <Pressable
        key={option.id}
        onPress={() => handleSelect(option.id)}
        onFocus={event => {
          if (Platform.OS === 'web') {
            const target = event.target as unknown as { matches?: (selector: string) => boolean };
            setFocusedCategory(target?.matches?.(':focus-visible') ? option.id : null);
          }
        }}
        onBlur={() => setFocusedCategory(prev => (prev === option.id ? null : prev))}
        accessibilityRole="button"
        accessibilityState={{ selected: isSelected }}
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
          state.pressed && styles.pressedFade,
          Platform.OS === 'web' ? styles.webNoDefaultOutline : null,
          Platform.OS === 'web' && focusedCategory === option.id ? styles.webFocusRing : null,
          Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
        ]}>
        <Text
          style={[
            styles.pillText,
            compact && styles.pillTextCompact,
            isSelected ? styles.textSelected : styles.textDefault,
          ]}>
          {option.label}
        </Text>
      </Pressable>
    );
  });

  if (wrap) {
    return <View style={[styles.wrapContainer, contentContainerStyle]}>{pills}</View>;
  }

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.container, contentContainerStyle]}>
      {pills}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    gap: 8,
    paddingVertical: 4,
  },
  wrapContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 4,
  },
  pill: {
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.full,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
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
    backgroundColor: '#F4F6F0',
    borderColor: Colors.light.borderStrong,
  },
  pillSelected: {
    ...ControlPresets.selectableActiveLime,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  pillTextCompact: {
    fontSize: 12.5,
  },
  textDefault: {
    color: Colors.light.text,
  },
  textSelected: {
    color: '#121212',
  },
  pressedFade: {
    opacity: 0.78,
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
});
