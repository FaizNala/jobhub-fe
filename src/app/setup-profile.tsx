import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Globe,
  MapPin,
  Plus,
  X,
} from 'lucide-react-native';
import { Colors, ControlPresets, Radius } from '@/constants/theme';
import { DisplayText, Text, TextInput } from '@/components/atoms/typography';
import {
  buildCvProfileUpdateFromOnboarding,
  CandidateProfile,
  getSuggestedSkillsForRoles,
  useOnboardingStore,
} from '@/modules/onboarding';
import { useAuthStore } from '@/modules/auth';
import { cvDocumentsService, cvService } from '@/modules/cv-studio';
import { queryClient, queryKeys } from '@/services/api/query-client';

type WorkModeId = 'remote' | 'hybrid' | 'onsite';
type CurrencyCode = 'IDR' | 'USD' | 'SGD' | 'EUR';

const QUICK_ROLES = [
  'Software Engineer',
  'Fullstack Engineer',
  'Product Manager',
  'UI/UX Designer',
  'Data Analyst',
  'Digital Marketing',
  'Finance & Accounting',
  'Operations & HR',
];

const SENIORITIES = [
  'Junior (0-2 yrs)',
  'Mid-level (3-5 yrs)',
  'Senior (5-8 yrs)',
  'Lead / Staff (8+ yrs)',
];

const WORK_MODES: {
  id: WorkModeId;
  label: string;
  desc: string;
  icon: typeof Globe;
}[] = [
  { id: 'remote', label: 'Full Remote', desc: 'Work from anywhere in your timezone', icon: Globe },
  { id: 'hybrid', label: 'Hybrid', desc: 'Mix of remote and office days', icon: Building2 },
  { id: 'onsite', label: 'On-site', desc: 'Dedicated office environment', icon: MapPin },
];

const BASE_LOCATION_OPTIONS = [
  'Indonesia',
  'Jakarta',
  'Bandung',
  'Surabaya',
  'Singapore',
];

const REMOTE_LOCATION_OPTION = 'Remote / Worldwide';

const CURRENCY_PRESETS: Record<
  CurrencyCode,
  {
    periodLabel: string;
    period: 'monthly' | 'yearly';
    options: { label: string; min?: number }[];
  }
> = {
  IDR: {
    period: 'monthly',
    periodLabel: 'TARGET MONTHLY BASE (IDR) · OPTIONAL',
    options: [
      { label: 'Rp 5jt - 8jt / mo', min: 5_000_000 },
      { label: 'Rp 8jt - 15jt / mo', min: 8_000_000 },
      { label: 'Rp 15jt - 25jt / mo', min: 15_000_000 },
      { label: 'Rp 25jt+ / mo', min: 25_000_000 },
      { label: 'Open / Flexible' },
    ],
  },
  USD: {
    period: 'yearly',
    periodLabel: 'TARGET ANNUAL BASE (USD) · OPTIONAL',
    options: [
      { label: '$60k - $90k / yr', min: 60_000 },
      { label: '$90k - $130k / yr', min: 90_000 },
      { label: '$130k - $175k / yr', min: 130_000 },
      { label: '$175k+ / yr', min: 175_000 },
      { label: 'Open / Flexible' },
    ],
  },
  SGD: {
    period: 'monthly',
    periodLabel: 'TARGET MONTHLY BASE (SGD) · OPTIONAL',
    options: [
      { label: 'S$4k - S$6k / mo', min: 4_000 },
      { label: 'S$6k - S$9k / mo', min: 6_000 },
      { label: 'S$9k - S$13k / mo', min: 9_000 },
      { label: 'S$13k+ / mo', min: 13_000 },
      { label: 'Open / Flexible' },
    ],
  },
  EUR: {
    period: 'yearly',
    periodLabel: 'TARGET ANNUAL BASE (EUR) · OPTIONAL',
    options: [
      { label: '€50k - €75k / yr', min: 50_000 },
      { label: '€75k - €105k / yr', min: 75_000 },
      { label: '€105k+ / yr', min: 105_000 },
      { label: 'Open / Flexible' },
    ],
  },
};

function dedupeCaseInsensitive(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of values) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

interface ChipOptionProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  variant?: 'single' | 'multi';
}

function ChipOption({
  label,
  selected,
  onPress,
  variant = 'single',
}: ChipOptionProps) {
  const isMulti = variant === 'multi';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected
          ? isMulti
            ? styles.chipMultiSelected
            : styles.chipSelected
          : styles.chipUnselected,
        pressed && styles.pressedSoft,
      ]}
      accessibilityRole={isMulti ? 'checkbox' : 'radio'}
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}>
      {selected ? (
        <Check
          size={14}
          color={isMulti ? '#2F4F00' : '#B8F23E'}
          strokeWidth={2.6}
        />
      ) : null}
      <Text
        style={[
          styles.chipText,
          selected
            ? isMulti
              ? styles.chipMultiTextSelected
              : styles.chipTextSelected
            : styles.chipTextUnselected,
        ]}>
        {label}
      </Text>
    </Pressable>
  );
}

export default function SetupProfileScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  const saveProfileSetup = useOnboardingStore((state) => state.saveProfileSetup);
  const existingProfile = useOnboardingStore((state) => state.candidateProfile);

  const [currentStep, setCurrentStep] = useState(1);
  const [stepHint, setStepHint] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Step 1: roles & optional seniority (empty by default, no assumed profile)
  const [selectedRoles, setSelectedRoles] = useState<string[]>(() =>
    dedupeCaseInsensitive([
      ...(existingProfile.roles ?? []),
      existingProfile.role || '',
    ])
  );
  const [roleInput, setRoleInput] = useState('');
  const [selectedSeniority, setSelectedSeniority] = useState<string>(
    existingProfile.seniority || ''
  );

  // Step 2: core skills
  const [selectedSkills, setSelectedSkills] = useState<string[]>(() =>
    dedupeCaseInsensitive(existingProfile.techStack ?? [])
  );
  const [skillInput, setSkillInput] = useState('');

  // Step 3: work setup, locations, optional salary
  const [selectedWorkModes, setSelectedWorkModes] = useState<WorkModeId[]>(() =>
    existingProfile.workModes && existingProfile.workModes.length > 0
      ? existingProfile.workModes
      : []
  );
  const [selectedLocations, setSelectedLocations] = useState<string[]>(() =>
    dedupeCaseInsensitive([
      ...(existingProfile.targetLocations ?? []),
      existingProfile.targetLocation || '',
    ])
  );
  const [locationInput, setLocationInput] = useState('');
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>(
    existingProfile.salaryCurrency || 'IDR'
  );
  const [selectedSalary, setSelectedSalary] = useState(existingProfile.targetSalary || '');

  const suggestedSkills = useMemo(
    () => getSuggestedSkillsForRoles(selectedRoles),
    [selectedRoles]
  );

  const customRoles = useMemo(
    () =>
      selectedRoles.filter(
        (role) => !QUICK_ROLES.some((q) => q.toLowerCase() === role.toLowerCase())
      ),
    [selectedRoles]
  );

  const customSkills = useMemo(
    () =>
      selectedSkills.filter(
        (skill) => !suggestedSkills.some((s) => s.toLowerCase() === skill.toLowerCase())
      ),
    [selectedSkills, suggestedSkills]
  );

  const allowsRemoteLocation =
    selectedWorkModes.length === 0 ||
    selectedWorkModes.includes('remote') ||
    selectedWorkModes.includes('hybrid');

  const locationSuggestions = useMemo(
    () =>
      allowsRemoteLocation
        ? [...BASE_LOCATION_OPTIONS, REMOTE_LOCATION_OPTION]
        : BASE_LOCATION_OPTIONS,
    [allowsRemoteLocation]
  );

  const customLocations = useMemo(
    () =>
      selectedLocations.filter(
        (loc) =>
          !locationSuggestions.some((s) => s.toLowerCase() === loc.toLowerCase()) &&
          loc.toLowerCase() !== REMOTE_LOCATION_OPTION.toLowerCase()
      ),
    [selectedLocations, locationSuggestions]
  );

  const activeCurrencyConfig = CURRENCY_PRESETS[selectedCurrency];

  const toggleItem = (
    list: string[],
    setter: (next: string[]) => void,
    item: string
  ) => {
    Haptics.selectionAsync().catch(() => {});
    setStepHint(null);
    setSaveError(null);
    const exists = list.some((entry) => entry.toLowerCase() === item.toLowerCase());
    if (exists) {
      setter(list.filter((entry) => entry.toLowerCase() !== item.toLowerCase()));
    } else {
      setter([...list, item]);
    }
  };

  const addCustomItem = (
    rawValue: string,
    list: string[],
    setter: (next: string[]) => void,
    clearInput: () => void
  ) => {
    const trimmed = rawValue.trim();
    if (!trimmed) return;
    Haptics.selectionAsync().catch(() => {});
    setStepHint(null);
    setSaveError(null);
    setter(dedupeCaseInsensitive([...list, trimmed]));
    clearInput();
  };

  const toggleWorkMode = (mode: WorkModeId) => {
    Haptics.selectionAsync().catch(() => {});
    setStepHint(null);
    setSaveError(null);
    const nextModes = selectedWorkModes.includes(mode)
      ? selectedWorkModes.filter((m) => m !== mode)
      : [...selectedWorkModes, mode];
    setSelectedWorkModes(nextModes);

    const onlyOnsite =
      nextModes.length > 0 &&
      !nextModes.includes('remote') &&
      !nextModes.includes('hybrid');
    if (onlyOnsite) {
      setSelectedLocations((prev) =>
        prev.filter((loc) => loc.toLowerCase() !== REMOTE_LOCATION_OPTION.toLowerCase())
      );
    }
  };

  const handleNext = async () => {
    if (isSaving) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setSaveError(null);

    if (currentStep === 1) {
      const nextRoles = dedupeCaseInsensitive([...selectedRoles, roleInput]);
      if (roleInput.trim()) {
        setSelectedRoles(nextRoles);
        setRoleInput('');
      }
      if (nextRoles.length === 0) {
        setStepHint('Add or select at least 1 target role to continue.');
        return;
      }
      setStepHint(null);
      setCurrentStep(2);
      return;
    }

    if (currentStep === 2) {
      const nextSkills = dedupeCaseInsensitive([...selectedSkills, skillInput]);
      if (skillInput.trim()) {
        setSelectedSkills(nextSkills);
        setSkillInput('');
      }
      if (nextSkills.length === 0) {
        setStepHint('Add or select at least 1 core skill to continue.');
        return;
      }
      setStepHint(null);
      setCurrentStep(3);
      return;
    }

    if (selectedWorkModes.length === 0) {
      setStepHint('Select at least 1 work arrangement.');
      return;
    }

    const nextRoles = dedupeCaseInsensitive([...selectedRoles, roleInput]);
    const nextSkills = dedupeCaseInsensitive([...selectedSkills, skillInput]);
    const rawLocations = dedupeCaseInsensitive([...selectedLocations, locationInput]);
    const nextLocations = allowsRemoteLocation
      ? rawLocations
      : rawLocations.filter(
          (loc) => loc.toLowerCase() !== REMOTE_LOCATION_OPTION.toLowerCase()
        );
    if (locationInput.trim()) {
      setSelectedLocations(nextLocations);
      setLocationInput('');
    }

    setStepHint(null);
    setIsSaving(true);

    const matchedSalaryOpt = activeCurrencyConfig.options.find(
      (opt) => opt.label === selectedSalary
    );
    const isFlexibleSalary = !selectedSalary || selectedSalary === 'Open / Flexible';
    const profileData: Partial<CandidateProfile> = {
      role: nextRoles[0] || '',
      roles: nextRoles,
      seniority: selectedSeniority,
      techStack: nextSkills,
      skills: nextSkills,
      workMode: selectedWorkModes[0],
      workModes: selectedWorkModes,
      targetLocation: nextLocations[0] || '',
      targetLocations: nextLocations,
      targetSalary: isFlexibleSalary ? '' : selectedSalary,
      salaryCurrency: isFlexibleSalary ? undefined : selectedCurrency,
      salaryMin: isFlexibleSalary ? undefined : matchedSalaryOpt?.min,
      salaryPeriod: isFlexibleSalary ? undefined : activeCurrencyConfig.period,
    };

    try {
      const mergedProfile: CandidateProfile = {
        ...existingProfile,
        ...profileData,
      };
      const existingCvRes = await cvService.getProfile();
      const dto = buildCvProfileUpdateFromOnboarding(mergedProfile, existingCvRes.data);
      const updatedRes = await cvService.updateProfile(dto);

      // Best-effort sync of primary role & seniority onto the user's base CV document
      try {
        const docsRes = await cvDocumentsService.list();
        const primaryDoc =
          docsRes.data.documents.find((d) => d.kind === 'base' && d.isPrimary) ??
          docsRes.data.documents.find((d) => d.kind === 'base');
        if (primaryDoc && (nextRoles[0] || selectedSeniority)) {
          await cvDocumentsService.update(primaryDoc.id, {
            version: primaryDoc.version,
            ...(nextRoles[0] ? { targetRole: nextRoles[0] } : {}),
            ...(selectedSeniority ? { seniority: selectedSeniority } : {}),
          });
        }
      } catch {
        // Non-blocking: profile preferences already saved
      }

      saveProfileSetup(profileData);
      queryClient.setQueryData(queryKeys.cv.profile(), updatedRes.data);
      queryClient.invalidateQueries({ queryKey: queryKeys.cv.documents() });
      queryClient.invalidateQueries({ queryKey: queryKeys.vacancies.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.pipeline.all });
      useAuthStore.getState().clearProfileSetupNeeded();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.replace('/');
    } catch {
      setSaveError("Couldn't save your preferences right now. Try again or skip for now.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleBack = () => {
    if (isSaving) return;
    Haptics.selectionAsync().catch(() => {});
    setStepHint(null);
    setSaveError(null);
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const handleSkipSetup = () => {
    if (isSaving) return;
    Haptics.selectionAsync().catch(() => {});
    useAuthStore.getState().clearProfileSetupNeeded();
    router.replace('/');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={[styles.page, isDesktop && styles.pageDesktop]}>
        <View style={[styles.header, styles.contentColumn]}>
          <View style={styles.headerTopRow}>
            <View style={styles.backSlot}>
              {currentStep > 1 ? (
                <Pressable
                  onPress={handleBack}
                  disabled={isSaving}
                  style={({ pressed }) => [
                    styles.backButton,
                    pressed && styles.pressedSoft,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Go to previous setup step">
                  <ArrowLeft size={18} color={Colors.light.text} />
                </Pressable>
              ) : null}
            </View>

            <View style={styles.progressTrackWrap}>
              <View
                style={styles.segmentsRow}
                accessibilityRole="progressbar"
                accessibilityLabel="Profile setup progress"
                accessibilityValue={{ min: 1, max: 3, now: currentStep }}>
                {[1, 2, 3].map((stepNum) => {
                  const isDone = stepNum < currentStep;
                  const isCurrent = stepNum === currentStep;
                  return (
                    <View
                      key={stepNum}
                      style={[
                        styles.progressSegment,
                        isDone && styles.progressSegmentDone,
                        isCurrent && styles.progressSegmentActive,
                      ]}
                    />
                  );
                })}
              </View>
              <Text style={styles.progressLabel}>{currentStep} / 3</Text>
            </View>

            <Pressable
              onPress={handleSkipSetup}
              disabled={isSaving}
              style={({ pressed }) => [
                styles.skipButton,
                pressed && styles.pressedSoft,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Skip profile setup for now">
              <Text style={styles.skipButtonText}>Skip</Text>
            </Pressable>
          </View>
        </View>

        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.contentColumn}>
            {/* STEP 1: Target Roles & Optional Experience Level */}
            {currentStep === 1 ? (
              <View style={styles.stepSection}>
                <DisplayText style={styles.stepTitle}>What roles are you targeting?</DisplayText>
                <Text style={styles.stepSubtitle}>
                  Add your specific job titles so Daily Match and Hunter AI score openings accurately.
                </Text>

                <View style={styles.groupHeaderRow}>
                  <Text style={styles.groupLabelInline}>TARGET ROLES</Text>
                  <Text style={styles.selectionCounter}>
                    {selectedRoles.length} selected · Min. 1
                  </Text>
                </View>

                <View style={styles.inputRow}>
                  <TextInput
                    style={styles.textInput}
                    value={roleInput}
                    onChangeText={(text) => {
                      setRoleInput(text);
                      if (stepHint) setStepHint(null);
                    }}
                    placeholder="Add a role (e.g. Fullstack Engineer, Accountant)"
                    placeholderTextColor="#5A5D54"
                    returnKeyType="done"
                    accessibilityLabel="Custom target role"
                    onSubmitEditing={() =>
                      addCustomItem(roleInput, selectedRoles, setSelectedRoles, () =>
                        setRoleInput('')
                      )
                    }
                  />
                  <Pressable
                    onPress={() =>
                      addCustomItem(roleInput, selectedRoles, setSelectedRoles, () =>
                        setRoleInput('')
                      )
                    }
                    style={({ pressed }) => [styles.addButton, pressed && styles.pressedSoft]}
                    accessibilityRole="button"
                    accessibilityLabel="Add target role">
                    <Plus size={16} color="#121212" strokeWidth={2.4} />
                    <Text style={styles.addButtonText}>Add</Text>
                  </Pressable>
                </View>

                {stepHint ? (
                  <Text style={styles.inlineHint} accessibilityLiveRegion="polite">
                    {stepHint}
                  </Text>
                ) : null}

                {customRoles.length > 0 ? (
                  <View style={styles.customChipsRow}>
                    {customRoles.map((role) => (
                      <View key={role} style={styles.customChip}>
                        <Text style={styles.customChipText}>{role}</Text>
                        <Pressable
                          onPress={() =>
                            toggleItem(selectedRoles, setSelectedRoles, role)
                          }
                          style={({ pressed }) => [
                            styles.customChipClose,
                            pressed && styles.pressedSoft,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove role ${role}`}>
                          <X size={13} color="#FFFFFF" />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                ) : null}

                <View style={styles.chipGrid}>
                  {QUICK_ROLES.map((role) => (
                    <ChipOption
                      key={role}
                      label={role}
                      variant="multi"
                      selected={selectedRoles.some(
                        (r) => r.toLowerCase() === role.toLowerCase()
                      )}
                      onPress={() => toggleItem(selectedRoles, setSelectedRoles, role)}
                    />
                  ))}
                </View>

                <Text style={[styles.groupLabel, { marginTop: 24 }]}>
                  EXPERIENCE LEVEL (OPTIONAL)
                </Text>
                <View style={styles.chipGrid} accessibilityRole="radiogroup">
                  {SENIORITIES.map((level) => {
                    const isSelected = selectedSeniority === level;
                    return (
                      <ChipOption
                        key={level}
                        label={level}
                        selected={isSelected}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setSelectedSeniority(isSelected ? '' : level);
                        }}
                      />
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* STEP 2: Core Skills (Role-aware + custom input) */}
            {currentStep === 2 ? (
              <View style={styles.stepSection}>
                <DisplayText style={styles.stepTitle}>Add your core skills</DisplayText>
                <Text style={styles.stepSubtitle}>
                  These power your job match score and initial CV profile.
                </Text>

                <View style={styles.groupHeaderRow}>
                  <Text style={styles.groupLabelInline}>CORE SKILLS</Text>
                  <Text style={styles.selectionCounter}>
                    {selectedSkills.length} selected · Min. 1
                  </Text>
                </View>

                <View style={styles.inputRow}>
                  <TextInput
                    style={styles.textInput}
                    value={skillInput}
                    onChangeText={(text) => {
                      setSkillInput(text);
                      if (stepHint) setStepHint(null);
                    }}
                    placeholder="Add a skill (e.g. Golang, Figma, Excel)"
                    placeholderTextColor="#5A5D54"
                    returnKeyType="done"
                    accessibilityLabel="Custom skill"
                    onSubmitEditing={() =>
                      addCustomItem(skillInput, selectedSkills, setSelectedSkills, () =>
                        setSkillInput('')
                      )
                    }
                  />
                  <Pressable
                    onPress={() =>
                      addCustomItem(skillInput, selectedSkills, setSelectedSkills, () =>
                        setSkillInput('')
                      )
                    }
                    style={({ pressed }) => [styles.addButton, pressed && styles.pressedSoft]}
                    accessibilityRole="button"
                    accessibilityLabel="Add skill">
                    <Plus size={16} color="#121212" strokeWidth={2.4} />
                    <Text style={styles.addButtonText}>Add</Text>
                  </Pressable>
                </View>

                {stepHint ? (
                  <Text style={styles.inlineHint} accessibilityLiveRegion="polite">
                    {stepHint}
                  </Text>
                ) : null}

                {customSkills.length > 0 ? (
                  <View style={styles.customChipsRow}>
                    {customSkills.map((skill) => (
                      <View key={skill} style={styles.customChipMulti}>
                        <Text style={styles.customChipMultiText}>{skill}</Text>
                        <Pressable
                          onPress={() =>
                            toggleItem(selectedSkills, setSelectedSkills, skill)
                          }
                          style={({ pressed }) => [
                            styles.customChipClose,
                            pressed && styles.pressedSoft,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove skill ${skill}`}>
                          <X size={13} color="#2F4F00" />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                ) : null}

                <View style={styles.chipGrid}>
                  {suggestedSkills.map((skill) => (
                    <ChipOption
                      key={skill}
                      label={skill}
                      variant="multi"
                      selected={selectedSkills.some(
                        (s) => s.toLowerCase() === skill.toLowerCase()
                      )}
                      onPress={() => toggleItem(selectedSkills, setSelectedSkills, skill)}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {/* STEP 3: Multi-Select Work Setup, Locations & Optional Compensation */}
            {currentStep === 3 ? (
              <View style={styles.stepSection}>
                <DisplayText style={styles.stepTitle}>
                  Where and how do you want to work?
                </DisplayText>
                <Text style={styles.stepSubtitle}>
                  Pick one or more arrangements. You can change these anytime in Profile.
                </Text>

                <View style={styles.groupHeaderRow}>
                  <Text style={styles.groupLabelInline}>WORK ARRANGEMENT</Text>
                  <Text style={styles.selectionCounter}>
                    {selectedWorkModes.length} selected · Min. 1
                  </Text>
                </View>

                <View style={styles.cardOptionGroup}>
                  {WORK_MODES.map((mode) => {
                    const isSelected = selectedWorkModes.includes(mode.id);
                    const IconComp = mode.icon;
                    return (
                      <Pressable
                        key={mode.id}
                        onPress={() => toggleWorkMode(mode.id)}
                        style={({ pressed }) => [
                          styles.modeCard,
                          isSelected ? styles.modeCardSelected : styles.modeCardUnselected,
                          pressed && styles.pressedSoft,
                        ]}
                        accessibilityRole="checkbox"
                        accessibilityLabel={mode.label}
                        accessibilityState={{ checked: isSelected }}>
                        <View style={styles.modeCardLeft}>
                          <View
                            style={[
                              styles.modeIconWrap,
                              isSelected
                                ? styles.modeIconWrapSelected
                                : styles.modeIconWrapUnselected,
                            ]}>
                            <IconComp
                              size={18}
                              color={isSelected ? '#B8F23E' : '#121212'}
                              strokeWidth={2}
                            />
                          </View>
                          <View style={{ flexShrink: 1 }}>
                            <Text
                              style={[
                                styles.modeCardTitle,
                                isSelected && styles.modeCardTitleSelected,
                              ]}>
                              {mode.label}
                            </Text>
                            <Text
                              style={[
                                styles.modeCardDesc,
                                isSelected && styles.modeCardDescSelected,
                              ]}>
                              {mode.desc}
                            </Text>
                          </View>
                        </View>
                        {isSelected ? (
                          <View style={styles.checkCircle}>
                            <Check size={14} color="#121212" strokeWidth={2.6} />
                          </View>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>

                {stepHint ? (
                  <Text
                    style={[styles.inlineHint, { marginTop: 10 }]}
                    accessibilityLiveRegion="polite">
                    {stepHint}
                  </Text>
                ) : null}

                <Text style={[styles.groupLabel, { marginTop: 22 }]}>
                  PREFERRED LOCATIONS (OPTIONAL)
                </Text>

                <View style={styles.inputRow}>
                  <TextInput
                    style={styles.textInput}
                    value={locationInput}
                    onChangeText={setLocationInput}
                    placeholder="Add city or country (e.g. Yogyakarta, Singapore)"
                    placeholderTextColor="#5A5D54"
                    returnKeyType="done"
                    accessibilityLabel="Custom preferred location"
                    onSubmitEditing={() =>
                      addCustomItem(
                        locationInput,
                        selectedLocations,
                        setSelectedLocations,
                        () => setLocationInput('')
                      )
                    }
                  />
                  <Pressable
                    onPress={() =>
                      addCustomItem(
                        locationInput,
                        selectedLocations,
                        setSelectedLocations,
                        () => setLocationInput('')
                      )
                    }
                    style={({ pressed }) => [styles.addButton, pressed && styles.pressedSoft]}
                    accessibilityRole="button"
                    accessibilityLabel="Add location">
                    <Plus size={16} color="#121212" strokeWidth={2.4} />
                    <Text style={styles.addButtonText}>Add</Text>
                  </Pressable>
                </View>

                {customLocations.length > 0 ? (
                  <View style={styles.customChipsRow}>
                    {customLocations.map((loc) => (
                      <View key={loc} style={styles.customChipMulti}>
                        <Text style={styles.customChipMultiText}>{loc}</Text>
                        <Pressable
                          onPress={() =>
                            toggleItem(selectedLocations, setSelectedLocations, loc)
                          }
                          style={({ pressed }) => [
                            styles.customChipClose,
                            pressed && styles.pressedSoft,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove location ${loc}`}>
                          <X size={13} color="#2F4F00" />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                ) : null}

                <View style={styles.chipGrid}>
                  {locationSuggestions.map((loc) => (
                    <ChipOption
                      key={loc}
                      label={loc}
                      variant="multi"
                      selected={selectedLocations.some(
                        (entry) => entry.toLowerCase() === loc.toLowerCase()
                      )}
                      onPress={() =>
                        toggleItem(selectedLocations, setSelectedLocations, loc)
                      }
                    />
                  ))}
                </View>

                <View style={[styles.groupHeaderRow, { marginTop: 22 }]}>
                  <Text style={styles.groupLabelInline}>{activeCurrencyConfig.periodLabel}</Text>
                  <View style={styles.currencyRow} accessibilityRole="radiogroup">
                    {(['IDR', 'USD', 'SGD', 'EUR'] as const).map((cur) => {
                      const active = selectedCurrency === cur;
                      return (
                        <Pressable
                          key={cur}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            setSelectedCurrency(cur);
                            setSelectedSalary('');
                          }}
                          style={({ pressed }) => [
                            styles.currencyChip,
                            active && styles.currencyChipActive,
                            pressed && styles.pressedSoft,
                          ]}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: active }}
                          accessibilityLabel={`Currency ${cur}`}>
                          <Text
                            style={[
                              styles.currencyChipText,
                              active && styles.currencyChipTextActive,
                            ]}>
                            {cur}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.chipGrid} accessibilityRole="radiogroup">
                  {activeCurrencyConfig.options.map((opt) => (
                    <ChipOption
                      key={opt.label}
                      label={opt.label}
                      selected={
                        opt.label === 'Open / Flexible'
                          ? !selectedSalary || selectedSalary === 'Open / Flexible'
                          : selectedSalary === opt.label
                      }
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setSelectedSalary(opt.label === 'Open / Flexible' ? '' : opt.label);
                      }}
                    />
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        </ScrollView>

        <View style={[styles.footer, styles.contentColumn]}>
          {saveError ? (
            <View style={styles.errorBanner} accessibilityLiveRegion="polite">
              <AlertCircle size={15} color="#991B1B" />
              <Text style={styles.errorBannerText}>{saveError}</Text>
            </View>
          ) : null}

          <Pressable
            onPress={handleNext}
            disabled={isSaving}
            style={({ pressed }) => [
              styles.primaryButton,
              isSaving && styles.primaryButtonDisabled,
              pressed && !isSaving && styles.primaryButtonPressed,
            ]}
            accessibilityRole="button"
            accessibilityState={{ busy: isSaving, disabled: isSaving }}
            accessibilityLabel={
              currentStep === 3 ? 'Save preferences and open workspace' : 'Continue to next step'
            }>
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Text style={styles.primaryButtonText}>
                  {currentStep === 3 ? 'Save & open workspace' : 'Next step'}
                </Text>
                <ArrowRight size={18} color="#FFFFFF" strokeWidth={2.4} />
              </>
            )}
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.light.card,
  },
  page: {
    flex: 1,
    width: '100%',
    backgroundColor: Colors.light.card,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 12,
    justifyContent: 'space-between',
  },
  pageDesktop: {
    paddingHorizontal: 36,
    paddingTop: 28,
    paddingBottom: 24,
  },
  contentColumn: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },

  header: {
    paddingBottom: 10,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  backSlot: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButton: {
    ...ControlPresets.iconCircle,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } as any, default: {} }),
  },
  progressTrackWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  segmentsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  progressSegment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D6DCD0',
  },
  progressSegmentDone: {
    backgroundColor: '#121212',
  },
  progressSegmentActive: {
    backgroundColor: '#2E6F00',
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.light.textMuted,
    letterSpacing: 0.2,
    fontVariant: ['tabular-nums'],
  },
  skipButton: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 8,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } as any, default: {} }),
  },
  skipButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.light.textMuted,
  },

  scrollArea: {
    flex: 1,
    minHeight: 0,
  },
  scrollContent: {
    paddingTop: 8,
    paddingBottom: 24,
  },
  stepSection: {
    paddingVertical: 8,
  },
  stepTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#121212',
    letterSpacing: -0.6,
    lineHeight: 30,
    marginBottom: 6,
  },
  stepSubtitle: {
    fontSize: 14,
    color: '#5A5D54',
    lineHeight: 20,
    marginBottom: 20,
  },
  groupLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#5A5D54',
    letterSpacing: 0.7,
    marginBottom: 10,
  },
  groupHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  groupLabelInline: {
    fontSize: 11,
    fontWeight: '800',
    color: '#5A5D54',
    letterSpacing: 0.7,
  },
  selectionCounter: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5A5D54',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    backgroundColor: '#F9FAF7',
    borderWidth: 1.5,
    borderColor: Colors.light.borderStrong,
    borderRadius: Radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#121212',
  },
  addButton: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    flexShrink: 0,
    ...Platform.select({ web: { cursor: 'pointer' } as any, default: {} }),
  },
  addButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#121212',
  },
  inlineHint: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#991B1B',
    marginBottom: 12,
  },
  customChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  customChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    paddingLeft: 14,
    paddingRight: 2,
    borderRadius: Radius.full,
    backgroundColor: '#121212',
  },
  customChipText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  customChipMulti: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    paddingLeft: 14,
    paddingRight: 2,
    borderRadius: Radius.full,
    backgroundColor: '#EFFCD3',
    borderWidth: 1,
    borderColor: '#4D7C0F',
  },
  customChipMultiText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#121212',
  },
  customChipClose: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } as any, default: {} }),
  },

  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  currencyRow: {
    flexDirection: 'row',
    gap: 6,
  },
  currencyChip: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } as any, default: {} }),
  },
  currencyChipActive: {
    backgroundColor: '#121212',
    borderColor: '#121212',
  },
  currencyChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#121212',
  },
  currencyChipTextActive: {
    color: '#FFFFFF',
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.full,
    borderWidth: 1,
    ...Platform.select({ web: { cursor: 'pointer' } as any, default: {} }),
  },
  chipSelected: {
    backgroundColor: '#121212',
    borderColor: '#121212',
  },
  chipMultiSelected: {
    backgroundColor: '#EFFCD3',
    borderColor: '#4D7C0F',
  },
  chipUnselected: {
    backgroundColor: '#FFFFFF',
    borderColor: Colors.light.borderStrong,
  },
  chipText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  chipTextSelected: {
    color: '#FFFFFF',
  },
  chipMultiTextSelected: {
    color: '#121212',
  },
  chipTextUnselected: {
    color: '#121212',
  },

  cardOptionGroup: {
    gap: 10,
  },
  modeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 68,
    padding: 14,
    borderRadius: Radius.md,
    borderWidth: 1.5,
    ...Platform.select({ web: { cursor: 'pointer' } as any, default: {} }),
  },
  modeCardSelected: {
    backgroundColor: '#121212',
    borderColor: '#121212',
  },
  modeCardUnselected: {
    backgroundColor: '#F9FAF7',
    borderColor: Colors.light.borderStrong,
  },
  modeCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 8,
  },
  modeIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeIconWrapSelected: {
    backgroundColor: '#1C1E1A',
  },
  modeIconWrapUnselected: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  modeCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#121212',
  },
  modeCardTitleSelected: {
    color: '#FFFFFF',
  },
  modeCardDesc: {
    fontSize: 12,
    color: '#5A5D54',
    marginTop: 2,
  },
  modeCardDescSelected: {
    color: '#D1D5DB',
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#B8F23E',
    alignItems: 'center',
    justifyContent: 'center',
  },

  footer: {
    paddingTop: 12,
    paddingBottom: 6,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.light.border,
    backgroundColor: Colors.light.card,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#991B1B',
  },
  primaryButtonDisabled: {
    opacity: 0.65,
  },
  primaryButton: {
    width: '100%',
    minHeight: 52,
    backgroundColor: Colors.light.darkAnchor,
    borderRadius: Radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...Platform.select({ web: { cursor: 'pointer' } as any, default: {} }),
  },
  primaryButtonPressed: {
    opacity: 0.88,
  },
  pressedSoft: {
    opacity: 0.8,
  },
  primaryButtonText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
});
