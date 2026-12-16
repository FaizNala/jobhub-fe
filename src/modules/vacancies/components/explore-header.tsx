import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Search } from 'lucide-react-native';
import { ControlPresets } from '@/constants/theme';
import { Heading, Label } from '@/components/atoms/typography';
import { CandidateAvatar } from '@/components/atoms/candidate-avatar';

interface ExploreHeaderProps {
  candidateName?: string;
  onOpenSearch?: () => void;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function ExploreHeader({
  candidateName = 'Candidate',
  onOpenSearch,
}: ExploreHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.userRow}>
        <CandidateAvatar size={44} name={candidateName} />

        <View style={styles.userInfo}>
          <Label style={styles.greetingText}>{getTimeGreeting()}</Label>
          <Heading style={styles.userName} numberOfLines={1}>
            {candidateName}
          </Heading>
        </View>

        {onOpenSearch ? (
          <Pressable
            onPress={onOpenSearch}
            accessibilityRole="button"
            accessibilityLabel="Search and filter jobs"
            style={state => [
              styles.searchButton,
              state.pressed && styles.searchButtonPressed,
              Platform.OS === 'web' && (state as { focused?: boolean }).focused
                ? styles.webFocusRing
                : null,
            ]}>
            <Search size={18} color="#121212" strokeWidth={2.2} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 10,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  userInfo: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  greetingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5A5D54',
    letterSpacing: 0.1,
  },
  userName: {
    fontSize: 19,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: -0.4,
  },
  searchButton: {
    ...ControlPresets.iconCircle,
    width: 44,
    height: 44,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E6DC',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  searchButtonPressed: {
    opacity: 0.78,
  },
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 2,
  } as any,
});
