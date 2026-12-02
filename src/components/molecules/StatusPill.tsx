import React from 'react';
import { View, Pressable, StyleSheet, Platform } from 'react-native';
import { AlertCircle } from 'lucide-react-native';
import { Colors, Radius } from '@/constants/theme';
import { Label, Text } from '@/components/atoms/typography';
import { IntegrationStatus } from '@/modules/integrations/types';

interface StatusPillProps {
  status: IntegrationStatus;
  isMenuContext?: boolean; // true when inside a menu/sheet context
}

export function StatusPill({ status, isMenuContext = false }: StatusPillProps) {
  if (status === 'coming_soon') {
    return (
      <View style={styles.comingSoonPill}>
        <Text style={styles.comingSoonText}>Soon</Text>
      </View>
    );
  }

  if (status === 'connected') {
    return (
      <View style={styles.connectedPill}>
        <View style={styles.connectedDot} />
        <Label style={styles.connectedText}>Connected</Label>
      </View>
    );
  }

  if (status === 'error') {
    return (
      <View style={styles.errorPill}>
        <AlertCircle size={14} color="#D97706" strokeWidth={2.2} />
        <Label style={styles.errorText}>Needs attention</Label>
      </View>
    );
  }

  // disconnected
  return (
    <View style={styles.disconnectedPill}>
      <Label style={styles.disconnectedText}>Not connected</Label>
    </View>
  );
}

const styles = StyleSheet.create({
  connectedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  connectedDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#16A34A',
  },
  connectedText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803D',
    letterSpacing: 0.3,
  },
  errorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
    letterSpacing: 0.3,
  },
  disconnectedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  disconnectedText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
    letterSpacing: 0.3,
  },
  comingSoonPill: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  comingSoonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
    letterSpacing: 0.3,
  },
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 2,
  } as any,
});

