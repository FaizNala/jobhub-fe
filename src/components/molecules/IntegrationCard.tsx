import React, { useState } from 'react';
import { View, Pressable, StyleSheet, Platform } from 'react-native';
import {
  Mail,
  Calendar,
  FileText,
  Link as LinkIcon,
  BookOpen,
  MessageSquare,
  MoreVertical,
} from 'lucide-react-native';
import { Colors, Radius, SurfacePresets } from '@/constants/theme';
import { Body, Heading, Label } from '@/components/atoms/typography';
import { Integration } from '@/modules/integrations/types';
import { StatusPill } from './StatusPill';
import { IntegrationMenu } from './IntegrationMenu';

const ICON_MAP = {
  Mail,
  Calendar,
  FileText,
  Linkedin: LinkIcon,
  BookOpen,
  MessageSquare,
};

interface IntegrationCardProps {
  integration: Integration;
  onPress: () => void;
  onMenuPress?: () => void;
  onConnect?: () => Promise<void>;
  onSync?: (id: string) => Promise<void>;
  onDisconnect?: (id: string) => Promise<void>;
  isLoading?: boolean;
}

export function IntegrationCard({
  integration,
  onPress,
  onMenuPress,
  onConnect,
  onSync,
  onDisconnect,
  isLoading,
}: IntegrationCardProps) {
  const IconComponent = ICON_MAP[integration.icon];
  const isComingSoon = integration.status === 'coming_soon';
  const isDisconnected = integration.status === 'disconnected';
  const isError = integration.status === 'error';
  const isConnected = integration.status === 'connected';
  const showActionButton = isDisconnected || isError;
  const lastSyncedText =
    integration.lastSynced && isConnected
      ? formatLastSynced(integration.lastSynced)
      : null;

  const [menuVisible, setMenuVisible] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);

  const handleActionPress = async (e: any) => {
    e?.stopPropagation?.();
    if (onConnect) {
      await onConnect();
    }
  };

  const handleSyncNow = async () => {
    setIsSyncing(true);
    try {
      if (onSync) {
        await onSync(integration.id);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDisconnect = async () => {
    setIsDisconnecting(true);
    try {
      if (onDisconnect) {
        await onDisconnect(integration.id);
      }
    } finally {
      setIsDisconnecting(false);
      setMenuVisible(false);
    }
  };

  return (
    <>
      <View
        style={[styles.card, isComingSoon && styles.cardDisabled]}
        accessibilityRole="group"
        accessibilityLabel={`${integration.name}: ${integration.description}`}>
        {/* Main Row: Icon + Text Content (Pressable) */}
        <Pressable
          onPress={() => !isComingSoon && onPress()}
          disabled={isComingSoon}
          style={state => [
            styles.mainRow,
            state.pressed && !isComingSoon && styles.mainRowPressed,
            Platform.OS === 'web' && (state as { focused?: boolean }).focused
              ? styles.webFocusRing
              : null,
            Platform.OS === 'web' && !isComingSoon ? ({ cursor: 'pointer' } as any) : null,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Open ${integration.name} details`}
          accessibilityState={{ disabled: isComingSoon }}>
          {/* Icon */}
          <View style={styles.iconContainer}>
            <IconComponent size={20} color="#121212" strokeWidth={1.8} />
          </View>

          {/* Text Content */}
          <View style={styles.textContent}>
            <Heading style={styles.name}>{integration.name}</Heading>
            <Body
              style={styles.description}
              numberOfLines={2}>
              {integration.description}
            </Body>
            {lastSyncedText && (
              <Body style={styles.syncedText}>{lastSyncedText}</Body>
            )}
          </View>
        </Pressable>

        {/* Menu Button: Positioned at Top Right (only when connected) */}
        {isConnected && (
          <Pressable
            onPress={() => setMenuVisible(true)}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            style={state => [
              styles.menuButton,
              state.pressed && styles.menuButtonPressed,
              Platform.OS === 'web' && (state as { focused?: boolean }).focused
                ? styles.webFocusRing
                : null,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Integration options menu">
            <MoreVertical size={18} color="#5A5D54" strokeWidth={2} />
          </Pressable>
        )}

        {/* Bottom Row: Status Pill + Action Button (indented, left-aligned, auto width) */}
        <View style={styles.bottomRow}>
          <StatusPill status={integration.status} />

          {showActionButton && (
            <Pressable
              onPress={handleActionPress}
              disabled={isLoading}
              style={state => [
                styles.actionButton,
                isError ? styles.actionButtonError : styles.actionButtonDefault,
                isLoading && styles.actionButtonLoading,
                state.pressed && !isLoading && styles.actionButtonPressed,
                Platform.OS === 'web' && (state as { focused?: boolean }).focused
                  ? styles.webFocusRing
                  : null,
              ]}
              accessibilityRole="button"
              accessibilityLabel={isError ? 'Reconnect integration' : 'Connect integration'}
              accessibilityState={{ busy: isLoading }}>
              <Label style={isError ? styles.actionButtonErrorText : styles.actionButtonText}>
                {isError ? 'Reconnect' : 'Connect'}
              </Label>
            </Pressable>
          )}
        </View>
      </View>

      {/* Integration Menu */}
      <IntegrationMenu
        visible={menuVisible}
        onClose={() => setMenuVisible(false)}
        onSyncNow={handleSyncNow}
        onPermissions={() => onMenuPress?.()}
        onDisconnect={handleDisconnect}
        isSyncing={isSyncing}
        isDisconnecting={isDisconnecting}
      />
    </>
  );
}

function formatLastSynced(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);

  if (minutes < 1) return 'Last synced: just now';
  if (minutes < 60) return `Last synced: ${minutes} min ago`;
  if (hours < 24) return `Last synced: ${hours}h ago`;
  return `Last synced: ${Math.floor(hours / 24)}d ago`;
}

const styles = StyleSheet.create({
  card: {
    ...SurfacePresets.cardStatic,
    borderRadius: Radius.md,
    padding: 16,
    paddingRight: 44, // Reserve space for menu button
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'visible', // Allow menu to overflow
  },
  cardDisabled: {
    opacity: 0.55,
    pointerEvents: 'none',
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    minHeight: 36, // Title row height
  },
  mainRowPressed: {
    opacity: 0.75,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: '#F4F6F0',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  textContent: {
    flex: 1,
    gap: 4,
    minWidth: 0,
    justifyContent: 'center', // Vertically center with menu button
  },
  name: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#121212',
  },
  description: {
    fontSize: 13,
    color: '#5A5D54',
    lineHeight: 18,
  },
  syncedText: {
    fontSize: 12,
    color: '#8E9487',
    fontStyle: 'italic',
    marginTop: 2,
  },
  menuButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  menuButtonPressed: {
    backgroundColor: 'rgba(0, 0, 0, 0.06)',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
    marginTop: 12,
    marginLeft: 52, // 40px icon + 12px gap
    minHeight: 32,
  },
  actionButton: {
    minHeight: 44,
    borderRadius: Radius.full,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  actionButtonDefault: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E6DC',
  },
  actionButtonError: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  actionButtonLoading: {
    opacity: 0.6,
  },
  actionButtonPressed: {
    opacity: 0.8,
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: 0.3,
  },
  actionButtonErrorText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400E',
    letterSpacing: 0.3,
  },
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 2,
  } as any,
});
