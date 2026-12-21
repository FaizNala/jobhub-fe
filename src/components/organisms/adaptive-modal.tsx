import React, { useEffect } from 'react';
import { Modal, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Colors, Radius, Shadows } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';

export type AdaptiveModalDesktopMode = 'dialog' | 'drawer';

interface AdaptiveModalProps {
  visible: boolean;
  onClose: () => void;
  desktopMode?: AdaptiveModalDesktopMode;
  maxWidth?: number;
  accessibilityLabel?: string;
  contentStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Responsive modal container: renders as a bottom sheet below 1024px and as either
 * a centered dialog or a right slide-over drawer on desktop viewports.
 */
export function AdaptiveModal({
  visible,
  onClose,
  desktopMode = 'dialog',
  maxWidth,
  accessibilityLabel = 'Close modal',
  contentStyle,
  children,
}: AdaptiveModalProps) {
  const { isDesktop, width } = useResponsive();

  useEffect(() => {
    if (process.env.EXPO_OS !== 'web' || !visible) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose, visible]);

  const overlayStyle = !isDesktop
    ? styles.overlaySheet
    : desktopMode === 'drawer'
      ? styles.overlayDrawer
      : styles.overlayDialog;

  const surfaceLayoutStyle: ViewStyle = !isDesktop
    ? styles.surfaceSheet
    : desktopMode === 'drawer'
      ? {
          ...styles.surfaceDrawer,
          width: Math.min(maxWidth ?? 540, Math.max(360, width - 48)),
        }
      : {
          ...styles.surfaceDialog,
          maxWidth: maxWidth ?? 680,
        };

  const backdropLabel = accessibilityLabel.toLowerCase().includes('backdrop')
    ? accessibilityLabel
    : `${accessibilityLabel} backdrop`;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}>
      <View style={[styles.overlayBase, overlayStyle]}>
        <Pressable
          onPress={onClose}
          style={styles.backdrop}
          accessibilityRole="button"
          accessibilityLabel={backdropLabel}
        />
        <View style={[styles.surfaceBase, surfaceLayoutStyle, contentStyle]}>
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlayBase: {
    flex: 1,
    backgroundColor: 'rgba(18, 18, 18, 0.48)',
  },
  overlaySheet: {
    justifyContent: 'flex-end',
  },
  overlayDialog: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  overlayDrawer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  surfaceBase: {
    backgroundColor: Colors.light.card,
    boxShadow: Shadows.overlay,
    overflow: 'hidden',
  },
  surfaceSheet: {
    width: '100%',
    maxHeight: '92%',
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    borderCurve: 'continuous',
    borderTopWidth: 1,
    borderColor: Colors.light.border,
  },
  surfaceDialog: {
    width: '100%',
    maxHeight: '88%',
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  surfaceDrawer: {
    height: '100%',
    maxWidth: '100%',
    borderLeftWidth: 1,
    borderColor: Colors.light.border,
  },
});
