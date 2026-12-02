import React, { useState } from 'react';
import {
  View,
  Pressable,
  ScrollView,
  StyleSheet,
  Modal,
  Platform,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import {
  Mail,
  Calendar,
  FileText,
  Link as LinkIcon,
  BookOpen,
  MessageSquare,
  X,
  Check,
} from 'lucide-react-native';
import { Colors, Radius, ControlPresets } from '@/constants/theme';
import { Label, Heading, Body, Text } from '@/components/atoms/typography';
import { Integration } from '@/modules/integrations/types';

const ICON_MAP = {
  Mail,
  Calendar,
  FileText,
  Linkedin: LinkIcon,
  BookOpen,
  MessageSquare,
};

interface IntegrationSheetProps {
  integration: Integration | null;
  visible: boolean;
  onClose: () => void;
  onConnect: (integrationId: string | any) => Promise<void>;
  onDisconnect: (integrationId: string | any) => Promise<void>;
  onToggleFeature: (integrationId: string | any, featureId: string, enabled: boolean) => Promise<void>;
  isConnecting?: boolean;
  isDisconnecting?: boolean;
  isSyncing?: string | null;
}

export function IntegrationSheet({
  integration,
  visible,
  onClose,
  onConnect,
  onDisconnect,
  onToggleFeature,
  isConnecting,
  isDisconnecting,
  isSyncing,
}: IntegrationSheetProps) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const [showDisconnectConfirm, setShowDisconnectConfirm] = useState(false);
  const [localFeatures, setLocalFeatures] = useState<Record<string, boolean>>({});

  if (!integration) return null;

  const IconComponent = ICON_MAP[integration.icon];
  const isConnected = integration.status === 'connected';

  const handleConnect = async () => {
    await onConnect(integration.id);
  };

  const handleDisconnectConfirm = async () => {
    setShowDisconnectConfirm(false);
    await onDisconnect(integration.id);
  };

  const handleToggleFeature = async (featureId: string, enabled: boolean) => {
    setLocalFeatures(prev => ({ ...prev, [featureId]: enabled }));
    await onToggleFeature(integration.id, featureId, enabled);
  };

  const content = (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <IconComponent size={24} color="#121212" strokeWidth={1.8} />
        </View>
        <Heading style={styles.headerTitle}>{integration.name}</Heading>
      </View>

      {/* Permissions Section */}
      <View style={styles.section}>
        <Label style={styles.sectionLabel}>WHAT JOBHUB CAN ACCESS</Label>
        <View style={styles.permissionsList}>
          {integration.permissions.map((permission, idx) => (
            <View key={idx} style={styles.permissionItem}>
              <Check size={14} color="#16A34A" strokeWidth={2.5} />
              <Body style={styles.permissionText}>{permission}</Body>
            </View>
          ))}
        </View>
      </View>

      {/* Capabilities Section */}
      <View style={styles.section}>
        <Label style={styles.sectionLabel}>WHAT JOBHUB WILL DO</Label>
        <View style={styles.capabilitiesList}>
          {integration.capabilities.map((capability, idx) => (
            <View key={idx} style={styles.capabilityItem}>
              <View style={styles.capabilityDot} />
              <Body style={styles.capabilityText}>{capability}</Body>
            </View>
          ))}
        </View>
      </View>

      {/* Features Section */}
      {integration.features.length > 0 && (
        <View style={styles.section}>
          <Label style={styles.sectionLabel}>PREFERENCES</Label>
          <View style={styles.featuresList}>
            {integration.features.map(feature => (
              <View key={feature.id} style={styles.featureItem}>
                <Body style={styles.featureName}>{feature.name}</Body>
                <Switch
                  value={localFeatures[feature.id] ?? feature.enabled}
                  onValueChange={val => handleToggleFeature(feature.id, val)}
                  disabled={!isConnected}
                />
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Actions */}
      <View style={styles.actionsSection}>
        {!isConnected ? (
          <Pressable
            onPress={handleConnect}
            disabled={isConnecting}
            style={state => [
              styles.primaryButton,
              isConnecting && styles.buttonLoading,
              state.pressed && !isConnecting && styles.buttonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Connect integration"
            accessibilityState={{ busy: isConnecting }}>
            {isConnecting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Label style={styles.primaryButtonText}>CONNECT WITH {integration.name.toUpperCase()}</Label>
            )}
          </Pressable>
        ) : (
          <>
            <Pressable
              onPress={() => setShowDisconnectConfirm(true)}
              disabled={isDisconnecting}
              style={state => [
                styles.disconnectButton,
                isDisconnecting && styles.buttonLoading,
                state.pressed && !isDisconnecting && styles.buttonPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Disconnect integration">
              {isDisconnecting ? (
                <ActivityIndicator size="small" color="#991B1B" />
              ) : (
                <Label style={styles.disconnectButtonText}>DISCONNECT</Label>
              )}
            </Pressable>
          </>
        )}

        <Pressable
          onPress={onClose}
          style={state => [styles.secondaryButton, state.pressed && styles.buttonPressed]}
          accessibilityRole="button"
          accessibilityLabel="Close">
          <Label style={styles.secondaryButtonText}>CANCEL</Label>
        </Pressable>
      </View>

      {/* Privacy Link */}
      <View style={styles.footer}>
        <Pressable
          onPress={() => {}}
          style={state => [
            styles.privacyLink,
            state.pressed && styles.privacyLinkPressed,
          ]}
          accessibilityRole="link">
          <Text style={styles.privacyLinkText}>Privacy policy</Text>
        </Pressable>
      </View>
    </ScrollView>
  );

  if (isDesktop) {
    return (
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={onClose}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={styles.centeredContainer}>
          <View style={styles.desktopModal}>
            <Pressable
              onPress={onClose}
              style={state => [
                styles.closeButton,
                state.pressed && styles.closeButtonPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Close modal">
              <X size={20} color="#121212" />
            </Pressable>
            {content}
          </View>
        </View>

        {/* Disconnect Confirmation Modal */}
        {showDisconnectConfirm && (
          <ConfirmDisconnectModal
            integrationName={integration.name}
            onConfirm={handleDisconnectConfirm}
            onCancel={() => setShowDisconnectConfirm(false)}
            isLoading={isDisconnecting}
          />
        )}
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
      <View style={styles.mobileModal}>
        <View style={styles.mobileHandle} />
        <Pressable
          onPress={onClose}
          style={state => [
            styles.closeButton,
            state.pressed && styles.closeButtonPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Close sheet">
          <X size={20} color="#121212" />
        </Pressable>
        {content}
      </View>

      {/* Disconnect Confirmation Modal */}
      {showDisconnectConfirm && (
        <ConfirmDisconnectModal
          integrationName={integration.name}
          onConfirm={handleDisconnectConfirm}
          onCancel={() => setShowDisconnectConfirm(false)}
          isLoading={isDisconnecting}
        />
      )}
    </Modal>
  );
}

interface ConfirmDisconnectModalProps {
  integrationName: string;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

function ConfirmDisconnectModal({
  integrationName,
  onConfirm,
  onCancel,
  isLoading,
}: ConfirmDisconnectModalProps) {
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel} />
      <View style={styles.centeredContainer}>
        <View style={styles.confirmDialog}>
          <Heading style={styles.confirmTitle}>Disconnect {integrationName}?</Heading>
          <Body style={styles.confirmBody}>
            You'll stop receiving updates from {integrationName}. You can reconnect anytime.
          </Body>
          <View style={styles.confirmActions}>
            <Pressable
              onPress={onCancel}
              disabled={isLoading}
              style={state => [
                styles.confirmSecondaryButton,
                state.pressed && styles.buttonPressed,
              ]}
              accessibilityRole="button">
              <Label style={styles.confirmSecondaryButtonText}>Keep Connected</Label>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              disabled={isLoading}
              style={state => [
                styles.confirmDangerButton,
                isLoading && styles.buttonLoading,
                state.pressed && !isLoading && styles.buttonPressed,
              ]}
              accessibilityRole="button"
              accessibilityState={{ busy: isLoading }}>
              {isLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Label style={styles.confirmDangerButtonText}>Disconnect</Label>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Switch({
  value,
  onValueChange,
  disabled,
}: {
  value: boolean;
  onValueChange: (val: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={() => !disabled && onValueChange(!value)}
      disabled={disabled}
      style={[
        styles.switchTrack,
        value && styles.switchTrackActive,
        disabled && styles.switchDisabled,
      ]}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}>
      <View style={[styles.switchThumb, value && styles.switchThumbActive]} />
    </Pressable>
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
  centeredContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  desktopModal: {
    width: '90%',
    maxWidth: 480,
    maxHeight: '90%',
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E6DC',
  },
  mobileModal: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    maxHeight: '90%',
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: '#E2E6DC',
  },
  mobileHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#D1D5DB',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 8,
    marginBottom: 8,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  header: {
    alignItems: 'center',
    gap: 12,
    marginBottom: 24,
  },
  headerIcon: {
    width: 56,
    height: 56,
    borderRadius: Radius.full,
    backgroundColor: '#F4F6F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#121212',
    textAlign: 'center',
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  closeButtonPressed: {
    opacity: 0.7,
  },
  section: {
    marginBottom: 24,
  },
  sectionLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#5A5D54',
    letterSpacing: 0.4,
    marginBottom: 8,
  },
  permissionsList: {
    gap: 8,
  },
  permissionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  permissionText: {
    fontSize: 13,
    color: '#121212',
    flex: 1,
    lineHeight: 18,
  },
  capabilitiesList: {
    gap: 8,
  },
  capabilityItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  capabilityDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#121212',
    marginTop: 7,
  },
  capabilityText: {
    fontSize: 13,
    color: '#121212',
    flex: 1,
    lineHeight: 18,
  },
  featuresList: {
    gap: 12,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#F9FAFB',
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  featureName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#121212',
  },
  switchTrack: {
    width: 44,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#E5E7EB',
    padding: 2,
    justifyContent: 'center',
  },
  switchTrackActive: {
    backgroundColor: '#B8F23E',
  },
  switchThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    marginLeft: 0,
  },
  switchThumbActive: {
    marginLeft: 20,
  },
  switchDisabled: {
    opacity: 0.5,
  },
  actionsSection: {
    gap: 10,
    marginBottom: 16,
  },
  primaryButton: {
    minHeight: 44,
    backgroundColor: '#121212',
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  disconnectButton: {
    minHeight: 44,
    backgroundColor: '#FFF5F5',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  disconnectButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#991B1B',
    letterSpacing: 0.3,
  },
  primaryButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  secondaryButton: {
    minHeight: 44,
    backgroundColor: '#F4F6F0',
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  secondaryButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: 0.3,
  },
  buttonLoading: {
    opacity: 0.7,
  },
  buttonPressed: {
    opacity: 0.8,
  },
  footer: {
    alignItems: 'center',
  },
  privacyLink: {
    padding: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  privacyLinkPressed: {
    opacity: 0.7,
  },
  privacyLinkText: {
    fontSize: 12,
    color: '#2F4F00',
    textDecorationLine: 'underline',
    fontWeight: '600',
  },
  confirmDialog: {
    width: '90%',
    maxWidth: 320,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.md,
    padding: 24,
    gap: 16,
    borderWidth: 1,
    borderColor: '#E2E6DC',
  },
  confirmTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#121212',
    textAlign: 'center',
  },
  confirmBody: {
    fontSize: 13,
    color: '#5A5D54',
    textAlign: 'center',
    lineHeight: 18,
  },
  confirmActions: {
    gap: 10,
    marginTop: 8,
  },
  confirmSecondaryButton: {
    minHeight: 44,
    backgroundColor: '#F4F6F0',
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmSecondaryButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: 0.3,
  },
  confirmDangerButton: {
    minHeight: 44,
    backgroundColor: '#DC2626',
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  confirmDangerButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
});
