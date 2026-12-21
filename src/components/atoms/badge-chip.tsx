import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { Colors, Radius } from '@/constants/theme';
import { Text } from '@/components/atoms/typography';

export type BadgeVariant = 'neutral' | 'lime' | 'dark' | 'outline' | 'purple' | 'yellow' | 'coral';

interface BadgeChipProps {
  label: string;
  variant?: BadgeVariant;
  icon?: React.ReactNode;
  style?: ViewStyle;
}

export function BadgeChip({ label, variant = 'neutral', icon, style }: BadgeChipProps) {
  const getVariantStyles = () => {
    switch (variant) {
      case 'lime':
        return {
          bg: Colors.light.primary,
          text: '#121212',
          border: 'transparent',
          fontWeight: '700' as const,
        };
      case 'dark':
        return {
          bg: Colors.light.darkAnchor,
          text: '#FFFFFF',
          border: 'transparent',
          fontWeight: '600' as const,
        };
      case 'outline':
        return {
          bg: 'transparent',
          text: Colors.light.text,
          border: Colors.light.border,
          fontWeight: '500' as const,
        };
      case 'purple':
        return {
          bg: '#F3E8FF',
          text: '#4C1D95',
          border: 'transparent',
          fontWeight: '600' as const,
        };
      case 'yellow':
        return {
          bg: '#FEF3C7',
          text: '#78350F',
          border: 'transparent',
          fontWeight: '600' as const,
        };
      case 'coral':
        return {
          bg: '#FEE2E2',
          text: '#991B1B',
          border: 'transparent',
          fontWeight: '600' as const,
        };
      case 'neutral':
      default:
        return {
          bg: Colors.light.tagBackground,
          text: Colors.light.tagText,
          border: 'transparent',
          fontWeight: '500' as const,
        };
    }
  };

  const current = getVariantStyles();

  return (
    <View
      style={[
        styles.chip,
        {
          backgroundColor: current.bg,
          borderColor: current.border,
          borderWidth: current.border !== 'transparent' ? 1 : 0,
        },
        style,
      ]}>
      {icon ? <View style={styles.iconBox}>{icon}</View> : null}
      <Text
        numberOfLines={1}
        ellipsizeMode="tail"
        style={[styles.label, { color: current.text, fontWeight: current.fontWeight }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    flexShrink: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
    alignSelf: 'flex-start',
  },
  iconBox: {
    marginRight: 6,
  },
  label: {
    flexShrink: 1,
    fontSize: 12,
    letterSpacing: -0.1,
  },
});
