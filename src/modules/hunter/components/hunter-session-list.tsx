import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { MessageSquare, Plus, Trash2, X } from 'lucide-react-native';
import { HunterSession } from '../hunter.types';
import { Body, Heading } from '@/components/atoms/typography';
import { Colors, ControlPresets, Radius } from '@/constants/theme';

interface HunterSessionListProps {
  sessions: HunterSession[];
  activeSessionId: string;
  onSelectSession: (sessionId: string) => void;
  onCreateNewSession: () => void;
  onDeleteSession: (sessionId: string) => void;
  onClose?: () => void;
  closeLabel?: string;
  title?: string;
  topPadding?: number;
  bottomPadding?: number;
  surfaceColor?: string;
}

function triggerLightHaptic() {
  if (process.env.EXPO_OS === 'ios') {
    Haptics.selectionAsync().catch(() => {});
  }
}

/** Shared session list body used inline in desktop split-view and inside the mobile drawer. */
export function HunterSessionList({
  sessions,
  activeSessionId,
  onSelectSession,
  onCreateNewSession,
  onDeleteSession,
  onClose,
  closeLabel = 'Close drawer',
  title = 'Chats',
  topPadding = 16,
  bottomPadding = 16,
  surfaceColor = Colors.light.card,
}: HunterSessionListProps) {
  const [hoveredSessionId, setHoveredSessionId] = useState<string | null>(null);
  const [focusedSessionId, setFocusedSessionId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!confirmDeleteId) return;
    const timer = setTimeout(() => setConfirmDeleteId(null), 3500);
    return () => clearTimeout(timer);
  }, [confirmDeleteId]);

  const handleSelect = (id: string) => {
    triggerLightHaptic();
    setConfirmDeleteId(null);
    onSelectSession(id);
    onClose?.();
  };

  const handleCreate = () => {
    triggerLightHaptic();
    setConfirmDeleteId(null);
    onCreateNewSession();
    onClose?.();
  };

  const handleDelete = (id: string, e: any) => {
    e?.stopPropagation?.();
    triggerLightHaptic();
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      return;
    }
    setConfirmDeleteId(null);
    onDeleteSession(id);
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: surfaceColor,
          paddingTop: topPadding,
          paddingBottom: bottomPadding,
        },
      ]}>
      <View style={styles.header}>
        <Heading style={styles.headerTitle}>{title}</Heading>
        {onClose ? (
          <Pressable
            onPress={onClose}
            style={(state) => [
              styles.closeButton,
              (state as { hovered?: boolean }).hovered && styles.buttonHovered,
              state.pressed && styles.buttonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={closeLabel}>
            <X size={18} color={Colors.light.text} />
          </Pressable>
        ) : null}
      </View>

      <Pressable
        onPress={handleCreate}
        style={(state) => [
          styles.newChatRow,
          (state as { hovered?: boolean }).hovered && styles.newChatRowHovered,
          state.pressed && styles.buttonPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Start a new chat">
        <Plus size={16} color={Colors.light.text} strokeWidth={2.2} />
        <Body style={styles.newChatText}>New chat</Body>
      </Pressable>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.sessionListContent}>
        {sessions.length === 0 ? (
          <View style={styles.emptyState}>
            <Body style={styles.emptyStateText}>
              No conversation history yet. Start a new chat above.
            </Body>
          </View>
        ) : null}

        {sessions.map((session) => {
          const isActive = session.id === activeSessionId;
          const showDelete =
            Platform.OS !== 'web' ||
            isActive ||
            hoveredSessionId === session.id ||
            focusedSessionId === session.id;

          return (
            <View
              key={session.id}
              onPointerEnter={
                Platform.OS === 'web'
                  ? () => setHoveredSessionId(session.id)
                  : undefined
              }
              onPointerLeave={
                Platform.OS === 'web'
                  ? () => setHoveredSessionId((cur) => (cur === session.id ? null : cur))
                  : undefined
              }
              style={[
                styles.sessionRow,
                isActive && styles.sessionRowActive,
              ]}>
              <Pressable
                onPress={() => handleSelect(session.id)}
                onFocus={
                  Platform.OS === 'web'
                    ? () => setFocusedSessionId(session.id)
                    : undefined
                }
                style={(state) => [
                  styles.sessionMainPressable,
                  !isActive && (state as { hovered?: boolean }).hovered && styles.sessionMainHovered,
                  state.pressed && styles.pressedFade,
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={session.title}>
                <MessageSquare
                  size={15}
                  color={isActive ? Colors.light.text : Colors.light.textSecondary}
                />
                <Body
                  style={[
                    styles.sessionText,
                    isActive && styles.sessionTextActive,
                  ]}
                  numberOfLines={1}>
                  {session.title}
                </Body>
              </Pressable>

              {showDelete ? (
                <Pressable
                  onPress={(e) => handleDelete(session.id, e)}
                  onFocus={
                    Platform.OS === 'web'
                      ? () => setFocusedSessionId(session.id)
                      : undefined
                  }
                  style={(state) => [
                    styles.deleteButton,
                    confirmDeleteId === session.id && {
                      width: undefined,
                      paddingHorizontal: 8,
                      backgroundColor: '#FEE2E2',
                    },
                    (state as { hovered?: boolean }).hovered && styles.buttonHovered,
                    state.pressed && styles.buttonPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={
                    confirmDeleteId === session.id
                      ? `Confirm delete ${session.title}`
                      : `Delete ${session.title}`
                  }>
                  {confirmDeleteId === session.id ? (
                    <Body style={{ fontSize: 11, fontWeight: '700', color: '#B91C1C' }}>
                      Delete?
                    </Body>
                  ) : (
                    <Trash2 size={14} color={Colors.light.textSecondary} />
                  )}
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 0,
    backgroundColor: Colors.light.card,
  },
  header: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EFF3E8',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.light.text,
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...(process.env.EXPO_OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  buttonHovered: {
    backgroundColor: Colors.light.background,
  },
  buttonPressed: {
    backgroundColor: Colors.light.tagBackground,
  },
  pressedFade: {
    opacity: 0.78,
  },
  newChatRow: {
    ...ControlPresets.secondaryOutline,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 12,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 14,
    minHeight: 44,
    ...(process.env.EXPO_OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  newChatRowHovered: {
    backgroundColor: Colors.light.background,
    borderColor: Colors.light.text,
  },
  newChatText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.light.text,
  },
  scroll: {
    flex: 1,
    minHeight: 0,
  },
  sessionListContent: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 4,
  },
  emptyState: {
    paddingHorizontal: 14,
    paddingVertical: 20,
  },
  emptyStateText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: Colors.light.textSecondary,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    paddingLeft: 4,
    paddingRight: 2,
    minHeight: 44,
  },
  sessionRowActive: {
    backgroundColor: '#E8EDE0',
  },
  sessionMainPressable: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    minHeight: 44,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    ...(process.env.EXPO_OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  sessionMainHovered: {
    backgroundColor: Colors.light.background,
  },
  sessionText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '500',
    color: '#3E4239',
  },
  sessionTextActive: {
    fontWeight: '700',
    color: Colors.light.text,
  },
  deleteButton: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    ...(process.env.EXPO_OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
});
