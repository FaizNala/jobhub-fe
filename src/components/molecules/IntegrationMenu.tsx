import React, { useRef, useEffect, useState } from 'react';
import {
  View,
  Pressable,
  StyleSheet,
  Modal,
  Platform,
  useWindowDimensions,
  TouchableOpacity,
} from 'react-native';
import { MoreVertical } from 'lucide-react-native';
import { Colors, Radius } from '@/constants/theme';
import { Label, Body } from '@/components/atoms/typography';

interface IntegrationMenuProps {
  visible: boolean;
  onClose: () => void;
  onSyncNow: () => Promise<void>;
  onPermissions: () => void;
  onDisconnect: () => Promise<void>;
  isSyncing?: boolean;
  isDisconnecting?: boolean;
  triggerRef?: React.RefObject<View>;
}

export function IntegrationMenu({
  visible,
  onClose,
  onSyncNow,
  onPermissions,
  onDisconnect,
  isSyncing,
  isDisconnecting,
}: IntegrationMenuProps) {
  const [menuPosition, setMenuPosition] = useState({ x: 0, y: 0 });
  const { width: screenWidth } = useWindowDimensions();

  const handleSyncNow = async () => {
    await onSyncNow();
    onClose();
  };

  const handleDisconnect = async () => {
    await onDisconnect();
    onClose();
  };

  if (Platform.OS === 'web') {
    // On web, render as a floating dropdown
    return (
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={onClose}>
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          onKeyDown={(e: any) => {
            if (e.key === 'Escape') onClose();
          }}>
          <View style={[styles.menuContainer, styles.webMenuContainer]}>
            <Pressable
              onPress={handleSyncNow}
              disabled={isSyncing}
              style={state => [
                styles.menuItem,
                state.pressed && styles.menuItemPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Sync now"
              accessibilityState={{ busy: isSyncing }}>
              <Body style={styles.menuItemText}>
                {isSyncing ? 'Syncing...' : 'Sync now'}
              </Body>
            </Pressable>

            <Pressable
              onPress={onPermissions}
              style={state => [
                styles.menuItem,
                state.pressed && styles.menuItemPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Permissions">
              <Body style={styles.menuItemText}>Permissions</Body>
            </Pressable>

            <View style={styles.divider} />

            <Pressable
              onPress={handleDisconnect}
              disabled={isDisconnecting}
              style={state => [
                styles.menuItem,
                state.pressed && styles.menuItemPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Disconnect"
              accessibilityState={{ busy: isDisconnecting }}>
              <Body style={styles.disconnectText}>
                {isDisconnecting ? 'Disconnecting...' : 'Disconnect'}
              </Body>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    );
  }

  // Mobile bottom sheet
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <View style={styles.mobileSheet}>
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
        />
        <View style={styles.mobileMenuContainer}>
          <View style={styles.mobileHandle} />

          <Pressable
            onPress={handleSyncNow}
            disabled={isSyncing}
            style={state => [
              styles.mobileMenuItem,
              state.pressed && styles.mobileMenuItemPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Sync now">
            <Body style={styles.mobileMenuItemText}>
              {isSyncing ? 'Syncing...' : 'Sync now'}
            </Body>
          </Pressable>

          <Pressable
            onPress={onPermissions}
            style={state => [
              styles.mobileMenuItem,
              state.pressed && styles.mobileMenuItemPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Permissions">
            <Body style={styles.mobileMenuItemText}>Permissions</Body>
          </Pressable>

          <View style={styles.mobileDivider} />

          <Pressable
            onPress={handleDisconnect}
            disabled={isDisconnecting}
            style={state => [
              styles.mobileMenuItem,
              state.pressed && styles.mobileMenuItemPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Disconnect">
            <Body style={styles.mobileDisconnectText}>
              {isDisconnecting ? 'Disconnecting...' : 'Disconnect'}
            </Body>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  menuContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    boxShadow: '0 10px 25px rgba(0, 0, 0, 0.1)',
  },
  webMenuContainer: {
    position: 'absolute',
    top: 60,
    right: 16,
    minWidth: 160,
    zIndex: 10000,
  },
  menuItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    minHeight: 44,
    justifyContent: 'center',
  },
  menuItemPressed: {
    backgroundColor: '#F9FAFB',
  },
  menuItemText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#121212',
  },
  disconnectText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#DC2626',
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E7EB',
  },
  mobileSheet: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  mobileMenuContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    paddingBottom: 24,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#E5E7EB',
  },
  mobileHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#D1D5DB',
    borderRadius: 2,
    alignSelf: 'center',
    marginVertical: 12,
  },
  mobileMenuItem: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 44,
    justifyContent: 'center',
  },
  mobileMenuItemPressed: {
    backgroundColor: '#F9FAFB',
  },
  mobileMenuItemText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#121212',
  },
  mobileDisconnectText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#DC2626',
  },
  mobileDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 8,
  },
});
