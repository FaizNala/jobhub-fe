import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Trash2, X } from 'lucide-react-native';
import { AdaptiveModal } from '@/components/organisms/adaptive-modal';
import { Body, Heading, Label, TextInput } from '@/components/atoms/typography';
import { Colors, ControlPresets, Radius } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { extractApiErrorMessage } from '@/services/api/api-client';
import { useUpdateCvDocument } from '../cv-documents.hooks';
import type {
  CvDocument,
  CvEntitlements,
  WorkModelType,
} from '../cv.types';

export interface CvSettingsModalProps {
  visible: boolean;
  document: CvDocument | null;
  entitlements: CvEntitlements;
  onClose: () => void;
  onArchive?: (id: string) => Promise<void> | void;
}

const WORK_MODELS: WorkModelType[] = ['Remote', 'Hybrid', 'On-Site'];

export function CvSettingsModal(props: CvSettingsModalProps) {
  if (!props.visible || !props.document) return null;
  return <CvSettingsModalBody key={props.document.id} {...props} document={props.document} />;
}

function CvSettingsModalBody({
  visible,
  document,
  entitlements,
  onClose,
  onArchive,
}: Omit<CvSettingsModalProps, 'document'> & { document: CvDocument }) {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const updateCvDoc = useUpdateCvDocument();

  const [title, setTitle] = useState(document.title || '');
  const [targetRole, setTargetRole] = useState(document.targetRole || '');
  const [workplaces, setWorkplaces] = useState<WorkModelType[]>(
    document.workplaceTypesOverride ?? []
  );
  const [salaryFloor, setSalaryFloor] = useState(
    document.salaryMinOverride ? String(document.salaryMinOverride) : ''
  );
  const [includeInMatching, setIncludeInMatching] = useState(
    document.includeInMatching
  );

  const [showGitHub, setShowGitHub] = useState(
    document.contactOverride?.showGitHub ?? true
  );
  const [showPortfolio, setShowPortfolio] = useState(
    document.contactOverride?.showPortfolio ?? true
  );
  const [emailOverride, setEmailOverride] = useState(
    document.contactOverride?.email ?? ''
  );
  const [phoneOverride, setPhoneOverride] = useState(
    document.contactOverride?.phone ?? ''
  );
  const [locationOverride, setLocationOverride] = useState(
    document.contactOverride?.location ?? ''
  );

  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!confirmingArchive) return;
    const timer = setTimeout(() => setConfirmingArchive(false), 3500);
    return () => clearTimeout(timer);
  }, [confirmingArchive]);

  const toggleWorkplace = (wm: WorkModelType) => {
    setWorkplaces((prev) =>
      prev.includes(wm) ? prev.filter((item) => item !== wm) : [...prev, wm]
    );
  };

  const handleSave = async () => {
    setErrorText(null);
    if (!title.trim()) {
      setErrorText('Enter a CV title.');
      return;
    }
    if (document.kind === 'base' && !targetRole.trim()) {
      setErrorText('Enter a target role for this Role CV.');
      return;
    }
    const parsedSalary = Number(salaryFloor.replace(/[^\d]/g, ''));

    try {
      const contactOverride: Record<string, unknown> = {
        showGitHub,
        showPortfolio,
      };
      if (emailOverride.trim()) contactOverride.email = emailOverride.trim();
      if (phoneOverride.trim()) contactOverride.phone = phoneOverride.trim();
      if (locationOverride.trim()) contactOverride.location = locationOverride.trim();

      await updateCvDoc.mutateAsync({
        id: document.id,
        dto: {
          version: document.version,
          title: title.trim(),
          ...(document.kind === 'base'
            ? {
                targetRole: targetRole.trim(),
                workplaceTypesOverride: workplaces,
                salaryMinOverride: parsedSalary > 0 ? parsedSalary : undefined,
                includeInMatching: entitlements.multiCvMatching
                  ? includeInMatching
                  : document.includeInMatching,
              }
            : {}),
          contactOverride,
        },
      });
      onClose();
    } catch (err) {
      setErrorText(extractApiErrorMessage(err, 'Unable to save CV settings.'));
    }
  };

  const handleArchive = async () => {
    if (!onArchive || document.isPrimary) return;
    if (!confirmingArchive) {
      setConfirmingArchive(true);
      return;
    }
    setErrorText(null);
    try {
      await onArchive(document.id);
      onClose();
    } catch (err) {
      setConfirmingArchive(false);
      setErrorText(extractApiErrorMessage(err, 'Unable to archive CV.'));
    }
  };

  return (
    <AdaptiveModal
      visible={visible}
      onClose={onClose}
      maxWidth={520}
      accessibilityLabel="Close CV settings modal"
      contentStyle={isDesktop ? styles.modalSurfaceDesktop : styles.modalSurfaceMobile}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.kav}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Heading style={styles.title}>CV Settings</Heading>
            <Pressable
              onPress={onClose}
              style={(state) => [
                styles.closeBtn,
                state.pressed && styles.pressedFade,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Close CV settings"
            >
              <X size={18} color="#121212" />
            </Pressable>
          </View>

          <ScrollView
            style={styles.body}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.bodyContent}
          >
            {errorText ? (
              <View style={styles.errorBox} accessibilityLiveRegion="polite">
                <Body style={styles.errorText}>{errorText}</Body>
              </View>
            ) : null}

            <Label style={styles.fieldLabel}>CV Title</Label>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Barista CV"
              placeholderTextColor="#5A5D54"
              style={styles.input}
              accessibilityLabel="CV title"
            />

            {document.kind === 'base' ? (
              <>
                <Label style={styles.fieldLabel}>Target Role</Label>
                <TextInput
                  value={targetRole}
                  onChangeText={setTargetRole}
                  placeholder="e.g. Specialty Barista"
                  placeholderTextColor="#5A5D54"
                  style={styles.input}
                  accessibilityLabel="Target role"
                />

                <Label style={styles.fieldLabel}>Preferred Workplace Override</Label>
                <Body style={styles.helperText}>
                  Leave unselected to use your Profile preference.
                </Body>
                <View style={styles.chipRow}>
                  {WORK_MODELS.map((wm) => {
                    const active = workplaces.includes(wm);
                    return (
                      <Pressable
                        key={wm}
                        onPress={() => toggleWorkplace(wm)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        style={(state) => [
                          styles.chip,
                          active && styles.chipActive,
                          state.pressed && styles.pressedFade,
                        ]}
                      >
                        <Label style={[styles.chipText, active && styles.chipTextActive]}>
                          {wm}
                        </Label>
                      </Pressable>
                    );
                  })}
                </View>

                <Label style={styles.fieldLabel}>Minimum Salary Override (optional)</Label>
                <TextInput
                  value={salaryFloor}
                  onChangeText={setSalaryFloor}
                  keyboardType="numeric"
                  placeholder="Use Profile default"
                  placeholderTextColor="#5A5D54"
                  style={styles.input}
                  accessibilityLabel="Minimum salary override"
                />

                {entitlements.multiCvMatching ? (
                  <View style={styles.toggleRow}>
                    <Body style={styles.toggleLabel}>Include in Match Deck & Explore</Body>
                    <Switch
                      value={includeInMatching}
                      onValueChange={setIncludeInMatching}
                      trackColor={{ false: '#D5DACD', true: '#2E6F00' }}
                      thumbColor="#FFFFFF"
                      accessibilityLabel="Include in Match Deck and Explore"
                    />
                  </View>
                ) : null}
              </>
            ) : null}

            <View style={styles.sectionDivider} />
            <Heading style={styles.sectionHeading}>Contact Visibility & Overrides</Heading>
            <Body style={styles.helperText}>
              Hide links irrelevant to this role, or leave inputs blank to use Profile defaults.
            </Body>

            <View style={styles.toggleRow}>
              <Body style={styles.toggleLabel}>Show GitHub on this CV</Body>
              <Switch
                value={showGitHub}
                onValueChange={setShowGitHub}
                trackColor={{ false: '#D5DACD', true: '#2E6F00' }}
                thumbColor="#FFFFFF"
                accessibilityLabel="Show GitHub on this CV"
              />
            </View>

            <View style={styles.toggleRow}>
              <Body style={styles.toggleLabel}>Show Portfolio on this CV</Body>
              <Switch
                value={showPortfolio}
                onValueChange={setShowPortfolio}
                trackColor={{ false: '#D5DACD', true: '#2E6F00' }}
                thumbColor="#FFFFFF"
                accessibilityLabel="Show Portfolio on this CV"
              />
            </View>

            <Label style={styles.fieldLabel}>Email Override (optional)</Label>
            <TextInput
              value={emailOverride}
              onChangeText={setEmailOverride}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="Use Profile default"
              placeholderTextColor="#5A5D54"
              style={styles.input}
            />

            <Label style={styles.fieldLabel}>Phone Override (optional)</Label>
            <TextInput
              value={phoneOverride}
              onChangeText={setPhoneOverride}
              keyboardType="phone-pad"
              placeholder="Use Profile default"
              placeholderTextColor="#5A5D54"
              style={styles.input}
            />

            <Label style={styles.fieldLabel}>Location Override (optional)</Label>
            <TextInput
              value={locationOverride}
              onChangeText={setLocationOverride}
              placeholder="Use Profile default"
              placeholderTextColor="#5A5D54"
              style={styles.input}
            />
          </ScrollView>

          <View
            style={[
              styles.footer,
              { paddingBottom: Math.max(insets.bottom + 12, 16) },
            ]}
          >
            <Pressable
              onPress={handleSave}
              disabled={updateCvDoc.isPending}
              accessibilityRole="button"
              accessibilityState={{ disabled: updateCvDoc.isPending }}
              style={(state) => [
                styles.primaryBtn,
                updateCvDoc.isPending && styles.disabled,
                state.pressed && styles.pressedFade,
              ]}
            >
              {updateCvDoc.isPending ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Label style={styles.primaryBtnText}>Save Settings</Label>
              )}
            </Pressable>

            {!document.isPrimary && onArchive ? (
              <Pressable
                onPress={handleArchive}
                accessibilityRole="button"
                accessibilityLabel={
                  confirmingArchive ? 'Confirm archiving CV' : 'Archive this CV'
                }
                style={(state) => [
                  styles.archiveBtn,
                  confirmingArchive && styles.archiveBtnConfirm,
                  state.pressed && styles.pressedFade,
                ]}
              >
                <Trash2 size={14} color="#991B1B" />
                <Label style={styles.archiveBtnText}>
                  {confirmingArchive ? 'Tap again to archive' : 'Archive CV'}
                </Label>
              </Pressable>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </AdaptiveModal>
  );
}

const styles = StyleSheet.create({
  modalSurfaceDesktop: {
    height: 640,
    maxHeight: '88%',
  },
  modalSurfaceMobile: {
    height: '88%',
    maxHeight: '92%',
  },
  kav: {
    flex: 1,
    minHeight: 0,
  },
  sheet: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.border,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#121212',
  },
  closeBtn: {
    ...ControlPresets.iconCircle,
    width: 44,
    height: 44,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  body: {
    flex: 1,
    minHeight: 0,
  },
  bodyContent: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 10,
  },
  sectionDivider: {
    height: 1,
    backgroundColor: Colors.light.border,
    marginVertical: 6,
  },
  sectionHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: '#121212',
  },
  helperText: {
    fontSize: 12,
    lineHeight: 17,
    color: '#5A5D54',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#121212',
    marginTop: 2,
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'web' ? 10 : 9,
    fontSize: 13.5,
    color: '#121212',
    backgroundColor: '#FFFFFF',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  chipActive: {
    backgroundColor: '#121212',
    borderColor: '#121212',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#343830',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  toggleRow: {
    minHeight: 50,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#F5F7F1',
  },
  toggleLabel: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#121212',
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.light.border,
    backgroundColor: '#FFFFFF',
    gap: 8,
  },
  primaryBtn: {
    minHeight: 46,
    borderRadius: Radius.full,
    backgroundColor: '#121212',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  primaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  archiveBtn: {
    minHeight: 44,
    borderRadius: Radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  archiveBtnConfirm: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  archiveBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#991B1B',
  },
  errorBox: {
    backgroundColor: '#FEE2E2',
    borderRadius: Radius.sm,
    padding: 10,
  },
  errorText: {
    fontSize: 12,
    color: '#991B1B',
  },
  disabled: {
    opacity: 0.55,
  },
  pressedFade: {
    opacity: 0.8,
  },
});
