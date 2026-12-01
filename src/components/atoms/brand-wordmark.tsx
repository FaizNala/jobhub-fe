import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { Colors } from '@/constants/theme';
import { DisplayText } from './typography';

interface BrandWordmarkProps {
  size?: number;
  style?: ViewStyle;
}

/**
 * Unified JobHub wordmark lockup matching the splash identity:
 * lowercase bold grotesque "jobhub" with trailing Electric Lime dot on baseline.
 */
export function BrandWordmark({ size = 22, style }: BrandWordmarkProps) {
  const dotSize = Math.max(6, Math.round(size * 0.25));
  return (
    <View style={[styles.row, style]} accessibilityRole="header">
      <DisplayText
        style={[
          styles.wordmark,
          {
            fontSize: size,
            lineHeight: Math.round(size * 1.15),
            letterSpacing: size >= 32 ? -1.4 : -0.8,
          },
        ]}>
        jobhub
      </DisplayText>
      <View
        style={[
          styles.dot,
          {
            width: dotSize,
            height: dotSize,
            borderRadius: dotSize / 2,
            marginLeft: Math.max(2, Math.round(size * 0.08)),
            marginBottom: Math.max(3, Math.round(size * 0.16)),
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  wordmark: {
    fontWeight: '800',
    color: Colors.light.text,
  },
  dot: {
    backgroundColor: Colors.light.primary,
  },
});
