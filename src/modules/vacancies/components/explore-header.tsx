import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Search } from 'lucide-react-native';
import { Radius } from '@/constants/theme';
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
        <CandidateAvatar size={40} name={candidateName} />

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
            accessibilityLabel="Browse all job openings"
            style={state => [
              styles.browseButton,
              process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                ? styles.browseButtonHover
                : null,
              state.pressed && styles.browseButtonPressed,
            ]}>
            <Search size={15} color="#121212" strokeWidth={2.2} />
            <Label style={styles.browseButtonText}>Browse Jobs</Label>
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
    gap: 10,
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
    fontSize: 18,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: -0.4,
  },
  browseButton: {
    minHeight: 44,
    paddingHorizontal: 13,
    borderRadius: Radius.full,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E6DC',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    flexShrink: 0,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  browseButtonHover: {
    backgroundColor: '#F4F6F0',
  },
  browseButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#121212',
  },
  browseButtonPressed: {
    opacity: 0.78,
  },
});
