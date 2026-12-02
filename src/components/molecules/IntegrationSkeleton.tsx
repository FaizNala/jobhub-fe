import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Colors, Radius, SurfacePresets } from '@/constants/theme';

const styles = StyleSheet.create({
  skeletonCard: {
    ...SurfacePresets.cardStatic,
    minHeight: 74,
    borderRadius: Radius.md,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  skeletonIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: '#E2E6DC',
  },
  skeletonContent: {
    flex: 1,
    gap: 6,
  },
  skeletonTitle: {
    height: 14,
    backgroundColor: '#E2E6DC',
    borderRadius: 4,
    width: '60%',
  },
  skeletonDesc: {
    height: 12,
    backgroundColor: '#E2E6DC',
    borderRadius: 4,
    width: '85%',
  },
  skeletonAction: {
    width: 70,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: '#E2E6DC',
  },
});

export function IntegrationSkeleton() {
  return (
    <View style={styles.skeletonCard}>
      <View style={styles.skeletonIcon} />
      <View style={styles.skeletonContent}>
        <View style={styles.skeletonTitle} />
        <View style={styles.skeletonDesc} />
      </View>
      <View style={styles.skeletonAction} />
    </View>
  );
}
