import React, { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HunterSession } from '../hunter.types';
import { HunterSessionList } from './hunter-session-list';
import { Colors } from '@/constants/theme';

interface HunterSessionDrawerProps {
  visible: boolean;
  onClose: () => void;
  sessions: HunterSession[];
  activeSessionId: string;
  onSelectSession: (sessionId: string) => void;
  onCreateNewSession: () => void;
  onDeleteSession: (sessionId: string) => void;
}

export function HunterSessionDrawer({
  visible,
  onClose,
  sessions,
  activeSessionId,
  onSelectSession,
  onCreateNewSession,
  onDeleteSession,
}: HunterSessionDrawerProps) {
  const insets = useSafeAreaInsets();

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

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <Pressable
          onPress={onClose}
          style={styles.backdrop}
          accessibilityRole="button"
          accessibilityLabel="Close conversation history drawer"
        />

        <View style={styles.drawerPanel}>
          <HunterSessionList
            sessions={sessions}
            activeSessionId={activeSessionId}
            onSelectSession={onSelectSession}
            onCreateNewSession={onCreateNewSession}
            onDeleteSession={onDeleteSession}
            onClose={onClose}
            topPadding={Math.max(insets.top + 12, 24)}
            bottomPadding={Math.max(insets.bottom + 12, 24)}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    flexDirection: 'row',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(18, 18, 18, 0.5)',
  },
  drawerPanel: {
    width: 300,
    maxWidth: '84%',
    backgroundColor: Colors.light.card,
    borderRightWidth: 1.5,
    borderRightColor: Colors.light.border,
  },
});
