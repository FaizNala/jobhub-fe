import React from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { X, BookmarkPlus, RotateCcw } from 'lucide-react-native';
import { Colors } from '@/constants/theme';
import { Text } from '@/components/atoms/typography';

interface MatchDeckControlsProps {
  onPass: () => void;
  onTrack: () => void;
  onUndo?: () => void;
  canUndo?: boolean;
  disabled?: boolean;
}

export function MatchDeckControls({
  onPass,
  onTrack,
  onUndo,
  canUndo = false,
  disabled = false,
}: MatchDeckControlsProps) {
  const undoDisabled = disabled || !canUndo || !onUndo;

  const handlePass = () => {
    if (disabled) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPass();
  };

  const handleTrack = () => {
    if (disabled) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    onTrack();
  };

  const handleUndo = () => {
    if (undoDisabled) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onUndo();
  };

  return (
    <View style={styles.controlsRow}>
      {/* Undo Action */}
      <Pressable
        onPress={handleUndo}
        disabled={undoDisabled}
        style={state => [
          styles.controlItem,
          undoDisabled && styles.undoDisabledBtn,
          state.pressed && !undoDisabled && styles.pressedFade,
          Platform.OS === 'web' && (state as { focused?: boolean }).focused
            ? styles.webFocusRing
            : null,
          Platform.OS === 'web'
            ? ({ cursor: undoDisabled ? 'not-allowed' : 'pointer' } as any)
            : null,
        ]}
        accessibilityRole="button"
        accessibilityState={{ disabled: undoDisabled }}
        accessibilityLabel="Undo last decision">
        <View style={styles.undoCircle}>
          <RotateCcw
            size={17}
            color={undoDisabled ? '#5A5D54' : '#121212'}
            strokeWidth={2.2}
          />
        </View>
        <Text style={styles.controlLabel}>Undo</Text>
      </Pressable>

      {/* Quiet Pass Circular Button */}
      <Pressable
        onPress={handlePass}
        disabled={disabled}
        style={state => [
          styles.controlItem,
          disabled && styles.disabledBtn,
          state.pressed && !disabled && styles.pressedFade,
          Platform.OS === 'web' && (state as { focused?: boolean }).focused
            ? styles.webFocusRing
            : null,
          Platform.OS === 'web'
            ? ({ cursor: disabled ? 'not-allowed' : 'pointer' } as any)
            : null,
        ]}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        accessibilityLabel="Pass this opportunity">
        {state => (
          <>
            <View style={[styles.passCircle, state.pressed && !disabled && styles.passCirclePressed]}>
              <X size={20} color="#5A5D54" strokeWidth={2.4} />
            </View>
            <Text style={styles.controlLabel}>Pass</Text>
          </>
        )}
      </Pressable>

      {/* Obsidian Track Circular Button */}
      <Pressable
        onPress={handleTrack}
        disabled={disabled}
        style={state => [
          styles.controlItem,
          disabled && styles.disabledBtn,
          state.pressed && !disabled && styles.pressedFade,
          Platform.OS === 'web' && (state as { focused?: boolean }).focused
            ? styles.webFocusRing
            : null,
          Platform.OS === 'web'
            ? ({ cursor: disabled ? 'not-allowed' : 'pointer' } as any)
            : null,
        ]}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        accessibilityLabel="Save to Tracker pipeline">
        <View style={styles.trackCircle}>
          <BookmarkPlus size={20} color="#B8F23E" strokeWidth={2.3} />
        </View>
        <Text style={styles.controlLabelStrong}>Track</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 24,
    paddingTop: 6,
    paddingBottom: 2,
  },
  controlItem: {
    minWidth: 52,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 12,
  },
  controlLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#5A5D54',
  },
  controlLabelStrong: {
    fontSize: 11,
    fontWeight: '800',
    color: '#121212',
  },
  disabledBtn: {
    opacity: 0.5,
  },
  undoDisabledBtn: {
    opacity: 0.45,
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
  undoCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Colors.light.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  passCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Colors.light.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  passCirclePressed: {
    backgroundColor: '#FEE2E2',
    borderColor: '#B91C1C',
  },
  trackCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#121212',
    borderWidth: 1.5,
    borderColor: '#121212',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
