import React from 'react';
import { Platform, Pressable, StyleSheet, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Colors, Radius } from '@/constants/theme';
import { Text } from '@/components/atoms/typography';

interface PillButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'dark' | 'primary' | 'outline';
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  style?: ViewStyle;
  disabled?: boolean;
}

export function PillButton({
  label,
  onPress,
  variant = 'dark',
  icon,
  iconPosition = 'left',
  style,
  disabled = false,
}: PillButtonProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withSpring(0.96, { damping: 15, stiffness: 300 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 300 });
  };

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress();
  };

  const getContainerStyle = () => {
    switch (variant) {
      case 'primary':
        return [styles.container, styles.primaryBg];
      case 'outline':
        return [styles.container, styles.outlineBg];
      case 'dark':
      default:
        return [styles.container, styles.darkBg];
    }
  };

  const getTextStyle = () => {
    switch (variant) {
      case 'primary':
        return styles.primaryText;
      case 'outline':
        return styles.outlineText;
      case 'dark':
      default:
        return styles.darkText;
    }
  };

  return (
    <Animated.View style={[animatedStyle, style]}>
      <Pressable
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={handlePress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        accessibilityLabel={label}
        style={state => [
          ...getContainerStyle(),
          disabled && styles.disabledBg,
          state.pressed && !disabled && styles.pressedFade,
          Platform.OS === 'web' && (state as { focused?: boolean }).focused
            ? styles.webFocusRing
            : null,
          Platform.OS === 'web'
            ? ({ cursor: disabled ? 'not-allowed' : 'pointer' } as any)
            : null,
        ]}>
        {icon && iconPosition === 'left' ? icon : null}
        <Text style={[styles.textBase, getTextStyle()]}>{label}</Text>
        {icon && iconPosition === 'right' ? icon : null}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 48,
    borderRadius: Radius.full,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minWidth: 100,
  },
  darkBg: {
    backgroundColor: Colors.light.darkAnchor,
  },
  primaryBg: {
    backgroundColor: Colors.light.primary,
  },
  outlineBg: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: Colors.light.borderStrong,
  },
  disabledBg: {
    opacity: 0.55,
  },
  pressedFade: {
    opacity: 0.84,
  },
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 2,
  } as any,
  textBase: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  darkText: {
    color: '#FFFFFF',
  },
  primaryText: {
    color: '#121212',
  },
  outlineText: {
    color: '#121212',
  },
});
