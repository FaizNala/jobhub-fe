import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { AlertCircle, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react-native';
import { getStatusTickerSummary, isTrivialPlanOnlySteps } from '../hunter.mapper';
import { HunterStatusStep } from '../hunter.types';
import { Body } from '@/components/atoms/typography';
import { Colors, Radius } from '@/constants/theme';

interface HunterStatusTickerProps {
  steps: HunterStatusStep[];
  isHunting?: boolean;
}

export function HunterStatusTicker({ steps, isHunting }: HunterStatusTickerProps) {
  const [isExpanded, setIsExpanded] = useState<boolean>(Boolean(isHunting));
  const prevHuntingRef = useRef<boolean>(Boolean(isHunting));
  const reducedMotion = useReducedMotion();
  const pulseOpacity = useSharedValue(1);

  useEffect(() => {
    const active = Boolean(isHunting);
    if (active && !prevHuntingRef.current) {
      setIsExpanded(true);
    } else if (!active && prevHuntingRef.current) {
      setIsExpanded(false);
    }
    prevHuntingRef.current = active;
  }, [isHunting]);

  useEffect(() => {
    if (isHunting && !reducedMotion) {
      pulseOpacity.value = 0.4;
      pulseOpacity.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 600 }),
          withTiming(0.35, { duration: 600 })
        ),
        -1,
        true
      );
    } else {
      cancelAnimation(pulseOpacity);
      pulseOpacity.value = 1;
    }
    return () => {
      cancelAnimation(pulseOpacity);
    };
  }, [isHunting, pulseOpacity, reducedMotion]);

  const animatedDotStyle = useAnimatedStyle(() => ({
    opacity: pulseOpacity.value,
  }));

  if (!steps || steps.length === 0 || (!isHunting && isTrivialPlanOnlySteps(steps))) {
    return null;
  }

  const meaningfulSteps = steps.filter(
    (s) =>
      (s.id !== 'step-plan' && !s.label.trim().toLowerCase().startsWith('planned')) ||
      Boolean(s.meta)
  );
  const displaySteps = meaningfulSteps.length > 0 ? meaningfulSteps : steps;
  const failedCount = displaySteps.filter((s) => s.status === 'failed').length;
  const completedCount = displaySteps.filter((s) => s.status === 'completed').length;
  const allFailed = !isHunting && failedCount > 0 && completedCount === 0;
  const hasPartialFailure = !isHunting && failedCount > 0 && completedCount > 0;
  const firstPendingIdx = displaySteps.findIndex((s) => s.status === 'pending');
  const summaryLabel = getStatusTickerSummary(steps, Boolean(isHunting));

  return (
    <View style={styles.container}>
      <Pressable
        onPress={() => setIsExpanded((prev) => !prev)}
        style={(state) => [
          styles.headerRow,
          (state as { hovered?: boolean }).hovered && styles.headerRowHovered,
          state.pressed && styles.pressedFade,
        ]}
        accessibilityRole="button"
        accessibilityState={{ expanded: isExpanded }}
        accessibilityLabel={`Toggle activity details: ${summaryLabel}`}>
        <View style={styles.headerLeft}>
          {isHunting ? (
            <Animated.View
              style={[styles.pulseDot, animatedDotStyle]}
              accessibilityElementsHidden
            />
          ) : allFailed ? (
            <AlertCircle size={14} color="#991B1B" />
          ) : hasPartialFailure ? (
            <AlertCircle size={14} color="#B45309" />
          ) : (
            <CheckCircle2 size={14} color="#2F4F00" />
          )}
          <Body style={styles.headerSummary} numberOfLines={1}>
            {summaryLabel}
          </Body>
        </View>

        {isExpanded ? (
          <ChevronUp size={14} color="#5A5D54" />
        ) : (
          <ChevronDown size={14} color="#5A5D54" />
        )}
      </Pressable>

      {isExpanded ? (
        <View style={styles.stepsList}>
          {displaySteps.map((step, idx) => {
            const isCompleted = step.status === 'completed';
            const isFailed = step.status === 'failed';
            const isRunning =
              Boolean(isHunting) &&
              (step.status === 'running' ||
                (!isCompleted && !isFailed && idx === firstPendingIdx));

            return (
              <View key={step.id || `step-${idx}`} style={styles.stepRow}>
                <View style={styles.iconBox}>
                  {isCompleted ? (
                    <CheckCircle2 size={13} color="#2F4F00" />
                  ) : isFailed ? (
                    <AlertCircle size={13} color="#991B1B" />
                  ) : isRunning ? (
                    <ActivityIndicator size="small" color="#121212" />
                  ) : (
                    <View style={styles.pendingDot} />
                  )}
                </View>

                <Body
                  style={[
                    styles.stepLabel,
                    isCompleted && styles.stepLabelCompleted,
                    isFailed && styles.stepLabelFailed,
                    isRunning && styles.stepLabelRunning,
                  ]}>
                  {step.label}
                </Body>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#F8FAF4',
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  headerRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  headerRowHovered: {
    backgroundColor: '#EFF3E8',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  pulseDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#15803D',
  },
  headerSummary: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12.5,
    lineHeight: 17,
    color: '#3E4239',
    flex: 1,
  },
  stepsList: {
    borderTopWidth: 1,
    borderTopColor: Colors.light.border,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 7,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBox: {
    width: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.light.borderStrong,
  },
  stepLabel: {
    fontSize: 12,
    lineHeight: 16,
    color: '#5A5D54',
    flex: 1,
  },
  stepLabelCompleted: {
    color: '#121212',
    fontWeight: '500',
  },
  stepLabelFailed: {
    color: '#991B1B',
    fontWeight: '500',
  },
  stepLabelRunning: {
    color: '#121212',
    fontWeight: '700',
  },
  pressedFade: {
    opacity: 0.8,
  },
});
