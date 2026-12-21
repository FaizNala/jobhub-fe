import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Body, Heading, Label } from '@/components/atoms/typography';
import { Colors } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';

interface WorkspaceHeaderProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  leftAccessory?: React.ReactNode;
  rightAccessory?: React.ReactNode;
  bottomBorder?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Canonical workspace page header shared across primary and account screens
 * so title scale, eyebrow hierarchy, and action alignment remain unified.
 */
export function WorkspaceHeader({
  eyebrow,
  title,
  subtitle,
  leftAccessory,
  rightAccessory,
  bottomBorder = false,
  style,
}: WorkspaceHeaderProps) {
  const { isDesktop, isTabletUp } = useResponsive();

  return (
    <View
      style={[
        styles.container,
        isDesktop ? styles.containerDesktop : styles.containerCompact,
        bottomBorder && styles.bottomBorder,
        style,
      ]}>
      <View style={styles.row}>
        <View style={styles.leftRow}>
          {leftAccessory ? <View style={styles.leftAccessory}>{leftAccessory}</View> : null}
          <View style={styles.titleBlock}>
            {eyebrow ? <Label style={styles.eyebrow}>{eyebrow}</Label> : null}
            <Heading
              style={[styles.title, isTabletUp ? styles.titleWide : styles.titleMobile]}
              numberOfLines={2}>
              {title}
            </Heading>
            {subtitle ? (
              <Body style={styles.subtitle} numberOfLines={2}>
                {subtitle}
              </Body>
            ) : null}
          </View>
        </View>

        {rightAccessory ? <View style={styles.rightAccessory}>{rightAccessory}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  containerDesktop: {
    paddingTop: 22,
    paddingBottom: 16,
  },
  containerCompact: {
    paddingTop: 14,
    paddingBottom: 12,
  },
  bottomBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    flexWrap: 'wrap',
  },
  leftRow: {
    flex: 1,
    minWidth: 200,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  leftAccessory: {
    flexShrink: 0,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: Colors.light.textSecondary,
  },
  title: {
    fontWeight: '800',
    color: Colors.light.text,
    letterSpacing: -0.5,
  },
  titleWide: {
    fontSize: 24,
    lineHeight: 28,
  },
  titleMobile: {
    fontSize: 22,
    lineHeight: 26,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: Colors.light.textSecondary,
  },
  rightAccessory: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
});
