import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Layout } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';

export type PageContainerVariant = 'narrow' | 'standard' | 'wide' | 'full';

interface PageContainerProps {
  variant?: PageContainerVariant;
  disableHorizontalPadding?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

const VARIANT_MAX_WIDTH: Record<PageContainerVariant, number | undefined> = {
  narrow: 760,
  standard: Layout.maxWidthWide,
  wide: Layout.maxWidthWorkspace,
  full: undefined,
};

/** Centers page content cleanly and applies tier-aware horizontal gutters across mobile, tablet, and desktop. */
export function PageContainer({
  variant = 'standard',
  disableHorizontalPadding = false,
  style,
  children,
}: PageContainerProps) {
  const { gutter } = useResponsive();
  const maxWidth = VARIANT_MAX_WIDTH[variant];

  return (
    <View
      style={[
        styles.container,
        maxWidth !== undefined ? { maxWidth } : null,
        !disableHorizontalPadding ? { paddingHorizontal: gutter } : null,
        style,
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    alignSelf: 'center',
  },
});
