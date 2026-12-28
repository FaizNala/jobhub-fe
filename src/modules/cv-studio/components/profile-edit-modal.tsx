import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Briefcase, Check, Plus, User, X } from 'lucide-react-native';
import { AdaptiveModal } from '@/components/organisms/adaptive-modal';
import { Colors, ControlPresets, Radius } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { Body, Heading, Label, Text, TextInput } from '@/components/atoms/typography';
import {
  CandidateProfile,
  JobPreferences,
  UpdateProfileDto,
  WorkModelType,
} from '../cv.types';

export interface ProfileEditModalProps {
  visible: boolean;
  profile: CandidateProfile | null;
  onClose: () => void;
  onSave: (dto: UpdateProfileDto) => Promise<void>;
}

const AVAILABLE_WORK_MODELS: WorkModelType[] = ['Remote', 'Hybrid', 'On-Site'];
const ROLE_SUGGESTIONS = [
  'Fullstack Engineer',
  'Product Manager',
  'UI/UX Designer',
  'Data Analyst',
];
const LOCATION_SUGGESTIONS = [
  'Indonesia',
  'Jakarta',
  'Bandung',
  'Singapore',
  'Remote / Worldwide',
];

function normalizeList(items: string[]): string[] {
  return Array.from(new Set(items.map(i => i.trim().toLowerCase()).filter(Boolean))).sort();
}

function deriveStructuredCompensation(
  rawText: string,
  existingPrefs?: JobPreferences
): Pick<JobPreferences, 'minCompensation' | 'salaryMin' | 'salaryCurrency' | 'salaryPeriod'> {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      minCompensation: '',
      salaryMin: undefined,
      salaryCurrency: undefined,
      salaryPeriod: undefined,
    };
  }

  if (trimmed === (existingPrefs?.minCompensation ?? '').trim()) {
    return {
      minCompensation: trimmed,
      salaryMin: existingPrefs?.salaryMin,
      salaryCurrency: existingPrefs?.salaryCurrency,
      salaryPeriod: existingPrefs?.salaryPeriod,
    };
  }

  const lower = trimmed.toLowerCase();
  let salaryCurrency: string | undefined;
  if (/\b(rp|idr)\b/.test(lower) || lower.startsWith('rp')) {
    salaryCurrency = 'IDR';
  } else if (lower.includes('s$') || /\bsgd\b/.test(lower)) {
    salaryCurrency = 'SGD';
  } else if (lower.includes('€') || /\beur\b/.test(lower)) {
    salaryCurrency = 'EUR';
  } else if (lower.includes('$') || /\busd\b/.test(lower)) {
    salaryCurrency = 'USD';
  }

  let salaryPeriod: 'monthly' | 'yearly' | undefined;
  if (/\/\s*yr|\byear|\bannual|\bpa\b/.test(lower)) {
    salaryPeriod = 'yearly';
  } else if (/\/\s*mo|\bmonth|\bbln\b|\bbulan/.test(lower)) {
    salaryPeriod = 'monthly';
  } else if (salaryCurrency === 'IDR' || salaryCurrency === 'SGD') {
    salaryPeriod = 'monthly';
  } else if (salaryCurrency === 'USD' || salaryCurrency === 'EUR') {
    salaryPeriod = 'yearly';
  }

  const amountMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(jt|juta|m|k)?/);
  let salaryMin: number | undefined;
  if (amountMatch) {
    const rawNum = amountMatch[1].replace(/,/g, '');
    const parsed = Number.parseFloat(rawNum);
    if (Number.isFinite(parsed) && parsed > 0) {
      const unit = amountMatch[2];
      if (unit === 'jt' || unit === 'juta' || unit === 'm') {
        salaryMin = Math.round(parsed * 1_000_000);
      } else if (unit === 'k') {
        salaryMin = Math.round(parsed * 1_000);
      } else {
        salaryMin = Math.round(parsed);
      }
    }
  }

  return {
    minCompensation: trimmed,
    salaryMin,
    salaryCurrency,
    salaryPeriod,
  };
}

export const ProfileEditModal: React.FC<ProfileEditModalProps> = (props) => {
  if (!props.visible) return null;
  return (
    <ProfileEditModalBody
      key={`${props.profile?.id ?? 'new'}-${props.profile?.updatedAt ?? 0}`}
      {...props}
    />
  );
};

const ProfileEditModalBody: React.FC<ProfileEditModalProps> = ({
  visible,
  profile,
  onClose,
  onSave,
}) => {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const initialRoles = useMemo(
    () => profile?.preferences?.targetRoles ?? [],
    [profile?.preferences?.targetRoles]
  );
  const initialModels = useMemo<WorkModelType[]>(() => {
    const models = profile?.preferences?.workModels;
    return models && models.length > 0 ? models : ['Remote', 'Hybrid'];
  }, [profile?.preferences?.workModels]);
  const initialLocations = useMemo(
    () => profile?.preferences?.targetLocations ?? [],
    [profile?.preferences?.targetLocations]
  );

  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [headline, setHeadline] = useState(profile?.headline ?? '');
  const [location, setLocation] = useState(profile?.location ?? '');

  const [targetRoles, setTargetRoles] = useState<string[]>(initialRoles);
  const [newRoleInput, setNewRoleInput] = useState('');

  const [workModels, setWorkModels] = useState<WorkModelType[]>(initialModels);

  const [targetLocations, setTargetLocations] = useState<string[]>(initialLocations);
  const [newLocationInput, setNewLocationInput] = useState('');

  const [minCompensation, setMinCompensation] = useState(
    profile?.preferences?.minCompensation ?? ''
  );

  const [isSaving, setIsSaving] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const isDirty = useMemo(() => {
    if (fullName !== (profile?.fullName ?? '')) return true;
    if (headline !== (profile?.headline ?? '')) return true;
    if (location !== (profile?.location ?? '')) return true;
    if (minCompensation !== (profile?.preferences?.minCompensation ?? '')) return true;
    if (newRoleInput.trim().length > 0 || newLocationInput.trim().length > 0) return true;
    if (normalizeList(targetRoles).join('|') !== normalizeList(initialRoles).join('|')) {
      return true;
    }
    if (normalizeList(workModels).join('|') !== normalizeList(initialModels).join('|')) {
      return true;
    }
    if (
      normalizeList(targetLocations).join('|') !== normalizeList(initialLocations).join('|')
    ) {
      return true;
    }
    return false;
  }, [
    fullName,
    headline,
    initialLocations,
    initialModels,
    initialRoles,
    location,
    minCompensation,
    newLocationInput,
    newRoleInput,
    profile?.fullName,
    profile?.headline,
    profile?.location,
    profile?.preferences?.minCompensation,
    targetLocations,
    targetRoles,
    workModels,
  ]);

  const handleRequestClose = () => {
    if (isSaving) return;
    if (isDirty) {
      setShowDiscardConfirm(true);
      return;
    }
    onClose();
  };

  const handleAddRole = (roleToAdd?: string) => {
    const role = (roleToAdd || newRoleInput).trim();
    if (!role) return;
    if (targetRoles.some(r => r.toLowerCase() === role.toLowerCase())) {
      setNewRoleInput('');
      return;
    }
    Haptics.selectionAsync().catch(() => {});
    setTargetRoles([...targetRoles, role]);
    setNewRoleInput('');
  };

  const handleRemoveRole = (roleToRemove: string) => {
    Haptics.selectionAsync().catch(() => {});
    setTargetRoles(targetRoles.filter(r => r !== roleToRemove));
  };

  const handleToggleWorkModel = (model: WorkModelType) => {
    Haptics.selectionAsync().catch(() => {});
    if (workModels.includes(model)) {
      if (workModels.length > 1) {
        setFormError(null);
        setWorkModels(workModels.filter(m => m !== model));
      } else {
        setFormError('Keep at least one preferred work model selected.');
      }
    } else {
      setFormError(null);
      setWorkModels([...workModels, model]);
    }
  };

  const handleAddLocation = (locToAdd?: string) => {
    const loc = (locToAdd || newLocationInput).trim();
    if (!loc) return;
    if (targetLocations.some(l => l.toLowerCase() === loc.toLowerCase())) {
      setNewLocationInput('');
      return;
    }
    Haptics.selectionAsync().catch(() => {});
    setTargetLocations([...targetLocations, loc]);
    setNewLocationInput('');
  };

  const handleRemoveLocation = (locToRemove: string) => {
    Haptics.selectionAsync().catch(() => {});
    setTargetLocations(targetLocations.filter(l => l !== locToRemove));
  };

  const handleSave = async () => {
    const trimmedName = fullName.trim();
    const trimmedHeadline = headline.trim();
    if (!trimmedName) {
      setFormError('Please enter your full name before saving.');
      return;
    }
    if (!trimmedHeadline) {
      setFormError('Please enter your current headline or role title.');
      return;
    }

    const pendingRole = newRoleInput.trim();
    const nextRoles =
      pendingRole && !targetRoles.some(r => r.toLowerCase() === pendingRole.toLowerCase())
        ? [...targetRoles, pendingRole]
        : targetRoles;

    const pendingLocation = newLocationInput.trim();
    const nextLocations =
      pendingLocation &&
      !targetLocations.some(l => l.toLowerCase() === pendingLocation.toLowerCase())
        ? [...targetLocations, pendingLocation]
        : targetLocations;

    const structuredComp = deriveStructuredCompensation(minCompensation, profile?.preferences);

    setFormError(null);
    setShowDiscardConfirm(false);
    setIsSaving(true);
    try {
      await onSave({
        fullName: trimmedName,
        headline: trimmedHeadline,
        location: location.trim(),
        preferences: {
          targetRoles: nextRoles,
          workModels,
          targetLocations: nextLocations,
          ...structuredComp,
        },
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onClose();
    } catch (err: any) {
      setFormError(err?.message || 'Unable to save profile changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  if (!profile) return null;

  return (
    <AdaptiveModal
      visible={visible}
      onClose={handleRequestClose}
      desktopMode="dialog"
      maxWidth={680}
      accessibilityLabel="Close profile edit modal"
      contentStyle={isDesktop ? styles.sheetSurfaceDesktop : styles.sheetSurfaceMobile}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.sheetContainer}>
        <View style={styles.sheetHeader}>
          <View style={styles.sheetTitleBlock}>
            <Heading style={styles.sheetTitle}>Edit Profile</Heading>
            <Body style={styles.sheetSubtitle}>
              Identity details & career search preferences
            </Body>
          </View>
          <Pressable
            onPress={handleRequestClose}
            disabled={isSaving}
            style={state => [
              styles.closeButton,
              process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                ? styles.webSurfaceHover
                : null,
              state.pressed && styles.pressedFade,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Close modal">
            <X size={18} color="#121212" />
          </Pressable>
        </View>

        {showDiscardConfirm ? (
          <View style={styles.discardBanner} accessibilityLiveRegion="polite">
            <Text style={styles.discardText}>Discard unsaved changes?</Text>
            <View style={styles.discardActions}>
              <Pressable
                onPress={() => setShowDiscardConfirm(false)}
                style={state => [
                  styles.discardKeepBtn,
                  state.pressed && styles.pressedFade,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Keep editing profile">
                <Label style={styles.discardKeepText}>Keep Editing</Label>
              </Pressable>
              <Pressable
                onPress={onClose}
                style={state => [
                  styles.discardConfirmBtn,
                  state.pressed && styles.pressedFade,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Discard unsaved changes">
                <Label style={styles.discardConfirmText}>Discard</Label>
              </Pressable>
            </View>
          </View>
        ) : null}

        {formError ? (
          <View style={styles.formErrorBanner} accessibilityLiveRegion="polite">
            <Text style={styles.formErrorText}>{formError}</Text>
          </View>
        ) : null}

        <ScrollView
          showsVerticalScrollIndicator={true}
          style={styles.modalScrollView}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollBody}>
          <View style={styles.formSection}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionIcon}>
                <User size={13} color="#121212" />
              </View>
              <Label style={styles.sectionHeaderLabel}>PROFILE INFORMATION</Label>
            </View>

            <View style={styles.inputGroup}>
              <Label style={styles.inputLabel}>FULL NAME *</Label>
              <TextInput
                style={styles.input}
                value={fullName}
                onChangeText={text => {
                  setFullName(text);
                  if (formError) setFormError(null);
                  if (showDiscardConfirm) setShowDiscardConfirm(false);
                }}
                placeholder="Your full name"
                placeholderTextColor="#5A5D54"
                accessibilityLabel="Full name"
              />
            </View>

            <View style={styles.inputGroup}>
              <Label style={styles.inputLabel}>CURRENT HEADLINE / ROLE *</Label>
              <TextInput
                style={styles.input}
                value={headline}
                onChangeText={text => {
                  setHeadline(text);
                  if (formError) setFormError(null);
                  if (showDiscardConfirm) setShowDiscardConfirm(false);
                }}
                placeholder="e.g. Fullstack Engineer or Product Manager"
                placeholderTextColor="#5A5D54"
                accessibilityLabel="Current headline or role"
              />
            </View>

            <View style={styles.inputGroup}>
              <Label style={styles.inputLabel}>BASE LOCATION</Label>
              <TextInput
                style={styles.input}
                value={location}
                onChangeText={text => {
                  setLocation(text);
                  if (showDiscardConfirm) setShowDiscardConfirm(false);
                }}
                placeholder="e.g. Jakarta, Indonesia or Remote"
                placeholderTextColor="#5A5D54"
                accessibilityLabel="Base location"
              />
            </View>
          </View>

          <View style={styles.formSection}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionIcon}>
                <Briefcase size={13} color="#121212" />
              </View>
              <Label style={styles.sectionHeaderLabel}>TARGET ROLES & PREFERENCES</Label>
            </View>

            <View style={styles.inputGroup}>
              <Label style={styles.inputLabel}>TARGET ROLES</Label>
              <View style={styles.addTagRow}>
                <TextInput
                  style={[styles.input, styles.addTagInput]}
                  value={newRoleInput}
                  onChangeText={setNewRoleInput}
                  placeholder="e.g. Backend Engineer"
                  placeholderTextColor="#5A5D54"
                  accessibilityLabel="Add a target role"
                  onSubmitEditing={() => handleAddRole()}
                  returnKeyType="done"
                />
                <Pressable
                  onPress={() => handleAddRole()}
                  style={state => [
                    styles.addTagButton,
                    process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                      ? styles.webLimeHover
                      : null,
                    state.pressed && styles.pressedFade,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Add target role">
                  <Plus size={15} color="#121212" />
                  <Text style={styles.addTagButtonText}>Add</Text>
                </Pressable>
              </View>

              {targetRoles.length > 0 ? (
                <View style={styles.tagsWrapper}>
                  {targetRoles.map(role => (
                    <View key={role} style={styles.tagChip}>
                      <Text style={styles.tagChipText}>{role}</Text>
                      <Pressable
                        onPress={() => handleRemoveRole(role)}
                        style={state => [
                          styles.tagRemoveBtn,
                          state.pressed && styles.pressedFade,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove role ${role}`}>
                        <X size={13} color="#2F4F00" />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={styles.suggestionsRow}>
                {ROLE_SUGGESTIONS.filter(
                  s => !targetRoles.some(r => r.toLowerCase() === s.toLowerCase())
                ).map(s => (
                  <Pressable
                    key={s}
                    onPress={() => handleAddRole(s)}
                    style={state => [
                      styles.suggestionPill,
                      process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                        ? styles.webSurfaceHover
                        : null,
                      state.pressed && styles.pressedFade,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Add suggested role ${s}`}>
                    <Text style={styles.suggestionText}>+ {s}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Label style={styles.inputLabel}>WORK MODEL PREFERENCE</Label>
              <View style={styles.pillsRow}>
                {AVAILABLE_WORK_MODELS.map(model => {
                  const isSelected = workModels.includes(model);
                  return (
                    <Pressable
                      key={model}
                      onPress={() => handleToggleWorkModel(model)}
                      style={state => [
                        styles.selectorPill,
                        isSelected && styles.selectorPillActive,
                        process.env.EXPO_OS === 'web' &&
                        !isSelected &&
                        (state as { hovered?: boolean }).hovered
                          ? styles.webSurfaceHover
                          : null,
                        state.pressed && styles.pressedFade,
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={`Work model ${model}`}>
                      <Text
                        style={[
                          styles.selectorPillText,
                          isSelected && styles.selectorPillTextActive,
                        ]}>
                        {model}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Body style={styles.helperText}>
                Select one or more preferred arrangements (at least one required).
              </Body>
            </View>

            <View style={styles.inputGroup}>
              <Label style={styles.inputLabel}>TARGET LOCATIONS / CITIES</Label>
              <View style={styles.addTagRow}>
                <TextInput
                  style={[styles.input, styles.addTagInput]}
                  value={newLocationInput}
                  onChangeText={setNewLocationInput}
                  placeholder="e.g. Yogyakarta or Singapore"
                  placeholderTextColor="#5A5D54"
                  accessibilityLabel="Add a target location"
                  onSubmitEditing={() => handleAddLocation()}
                  returnKeyType="done"
                />
                <Pressable
                  onPress={() => handleAddLocation()}
                  style={state => [
                    styles.addTagButton,
                    process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                      ? styles.webLimeHover
                      : null,
                    state.pressed && styles.pressedFade,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Add target location">
                  <Plus size={15} color="#121212" />
                  <Text style={styles.addTagButtonText}>Add</Text>
                </Pressable>
              </View>

              {targetLocations.length > 0 ? (
                <View style={styles.tagsWrapper}>
                  {targetLocations.map(loc => (
                    <View key={loc} style={styles.tagChip}>
                      <Text style={styles.tagChipText}>{loc}</Text>
                      <Pressable
                        onPress={() => handleRemoveLocation(loc)}
                        style={state => [
                          styles.tagRemoveBtn,
                          state.pressed && styles.pressedFade,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove location ${loc}`}>
                        <X size={13} color="#2F4F00" />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={styles.suggestionsRow}>
                {LOCATION_SUGGESTIONS.filter(
                  s => !targetLocations.some(l => l.toLowerCase() === s.toLowerCase())
                ).map(s => (
                  <Pressable
                    key={s}
                    onPress={() => handleAddLocation(s)}
                    style={state => [
                      styles.suggestionPill,
                      process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                        ? styles.webSurfaceHover
                        : null,
                      state.pressed && styles.pressedFade,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Add suggested location ${s}`}>
                    <Text style={styles.suggestionText}>+ {s}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Label style={styles.inputLabel}>EXPECTED COMPENSATION</Label>
              <TextInput
                style={styles.input}
                value={minCompensation}
                onChangeText={text => {
                  setMinCompensation(text);
                  if (showDiscardConfirm) setShowDiscardConfirm(false);
                }}
                placeholder="e.g. Rp 15jt - 25jt / mo or $90k - $130k / yr"
                placeholderTextColor="#5A5D54"
                accessibilityLabel="Expected compensation"
              />
              <Body style={styles.helperText}>
                Include currency and period (e.g. Rp / mo or $ / yr) to keep match filters accurate.
              </Body>
            </View>
          </View>
        </ScrollView>

        <View
          style={[
            styles.sheetFooter,
            { paddingBottom: isDesktop ? 18 : Math.max(insets.bottom + 14, 20) },
          ]}>
          <Pressable
            onPress={handleSave}
            disabled={isSaving}
            style={state => [
              styles.saveButton,
              isSaving && styles.disabledButton,
              process.env.EXPO_OS === 'web' &&
              !isSaving &&
              (state as { hovered?: boolean }).hovered
                ? styles.webDarkHover
                : null,
              state.pressed && !isSaving && styles.pressedFade,
            ]}
            accessibilityRole="button"
            accessibilityState={{ busy: isSaving, disabled: isSaving }}
            accessibilityLabel="Save profile changes">
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Check size={16} color="#FFFFFF" />
                <Text style={styles.saveButtonText}>Save changes</Text>
              </>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </AdaptiveModal>
  );
};

const styles = StyleSheet.create({
  sheetSurfaceMobile: {
    height: '86%',
    maxHeight: '92%',
  },
  sheetSurfaceDesktop: {
    height: '84%',
    maxHeight: 780,
  },
  sheetContainer: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  modalScrollView: {
    flex: 1,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F4F6F0',
  },
  sheetTitleBlock: {
    flex: 1,
    paddingRight: 12,
    gap: 2,
  },
  sheetTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: -0.1,
  },
  sheetSubtitle: {
    fontSize: 12,
    color: '#5A5D54',
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  discardBanner: {
    marginHorizontal: 20,
    marginTop: 12,
    backgroundColor: '#FFF8E1',
    borderWidth: 1,
    borderColor: '#F3E3A7',
    borderRadius: Radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  discardText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#7A5806',
  },
  discardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  discardKeepBtn: {
    ...ControlPresets.secondaryOutline,
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  discardKeepText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#121212',
  },
  discardConfirmBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    backgroundColor: '#991B1B',
    justifyContent: 'center',
    alignItems: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  discardConfirmText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  formErrorBanner: {
    marginHorizontal: 20,
    marginTop: 12,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  formErrorText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#991B1B',
  },
  scrollBody: {
    paddingHorizontal: 20,
    paddingVertical: 18,
    gap: 24,
  },
  formSection: {
    gap: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F4F6F0',
  },
  sectionIcon: {
    width: 24,
    height: 24,
    borderRadius: Radius.full,
    backgroundColor: '#F4F6F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeaderLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: 0.5,
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5A5D54',
    letterSpacing: 0.4,
  },
  helperText: {
    fontSize: 11.5,
    color: '#5A5D54',
    lineHeight: 16,
  },
  input: {
    minHeight: 44,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    borderRadius: Radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13.5,
    color: '#121212',
  },
  addTagRow: {
    flexDirection: 'row',
    gap: 8,
  },
  addTagInput: {
    flex: 1,
  },
  addTagButton: {
    minHeight: 44,
    backgroundColor: '#B8F23E',
    paddingHorizontal: 16,
    borderRadius: Radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  addTagButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#121212',
  },
  tagsWrapper: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  tagChip: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFFCD3',
    paddingLeft: 14,
    paddingRight: 2,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#B8F23E',
  },
  tagChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2F4F00',
  },
  tagRemoveBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.full,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  suggestionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  suggestionPill: {
    ...ControlPresets.secondaryOutline,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  suggestionText: {
    fontSize: 11.5,
    color: '#5A5D54',
    fontWeight: '600',
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  selectorPill: {
    ...ControlPresets.selectableDefault,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  selectorPillActive: {
    ...ControlPresets.selectableActiveDark,
  },
  selectorPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5A5D54',
  },
  selectorPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  sheetFooter: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
    borderTopWidth: 1,
    borderTopColor: '#F4F6F0',
    backgroundColor: '#FFFFFF',
  },
  saveButton: {
    minHeight: 48,
    backgroundColor: '#121212',
    paddingVertical: 12,
    borderRadius: Radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  disabledButton: {
    opacity: 0.65,
  },
  saveButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  pressedFade: {
    opacity: 0.78,
  },
  webSurfaceHover: {
    backgroundColor: '#F4F6F0',
  },
  webLimeHover: {
    backgroundColor: '#C5F65D',
  },
  webDarkHover: {
    backgroundColor: '#252622',
  },
});
