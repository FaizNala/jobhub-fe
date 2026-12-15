import React from 'react';
import { Platform, ScrollView, Pressable, StyleSheet } from 'react-native';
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
}

export function FilterPillBar({ selectedCategory, onSelectCategory }: FilterPillBarProps) {
  const handleSelect = (category: JobCategory) => {
    Haptics.selectionAsync().catch(() => {});
    onSelectCategory(category);
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}>
      {FILTER_OPTIONS.map(option => {
        const isSelected = selectedCategory === option.id;
        return (
          <Pressable
            key={option.id}
            onPress={() => handleSelect(option.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            style={state => [
              styles.pill,
              isSelected ? styles.pillSelected : styles.pillDefault,
              state.pressed && styles.pressedFade,
              Platform.OS === 'web' && (state as { focused?: boolean }).focused
                ? styles.webFocusRing
                : null,
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
            ]}>
            <Text style={[styles.pillText, isSelected ? styles.textSelected : styles.textDefault]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    gap: 8,
    paddingVertical: 4,
  },
  pill: {
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  pillDefault: {
    ...ControlPresets.tabDefault,
  },
  pillSelected: {
    ...ControlPresets.selectableActiveLime,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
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
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 2,
  } as any,
});
