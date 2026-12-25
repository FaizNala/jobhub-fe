import React, { useState } from 'react';
import {
  ActivityIndicator,
  View,
  StyleSheet,
  Pressable,
  ScrollView,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Check, ArrowRight, ArrowLeft, Globe, Building2, MapPin } from 'lucide-react-native';
import { Colors, ControlPresets, Radius } from '@/constants/theme';
import { DisplayText, Text } from '@/components/atoms/typography';
import {
  buildCvProfileUpdateFromOnboarding,
  CandidateProfile,
  useOnboardingStore,
} from '@/modules/onboarding';
import { useAuthStore } from '@/modules/auth';
import { cvService } from '@/modules/cv-studio';
import { queryClient, queryKeys } from '@/services/api/query-client';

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
      style={({ pressed, focused }: any) => [
        styles.chip,
        selected
          ? isMulti
            ? styles.chipMultiSelected
            : styles.chipSelected
          : styles.chipUnselected,
        Platform.OS === 'web' && focused && styles.webFocusRing,
        pressed && styles.pressedSoft,
      ]}
      accessibilityRole={isMulti ? 'checkbox' : 'radio'}
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}>
      {selected && (
        <Check
          size={14}
          color={isMulti ? '#2F4F00' : '#B8F23E'}
          strokeWidth={2.6}
        />
      )}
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

  const [currentStep, setCurrentStep] = useState(1);
  const [skillLimitHint, setSkillLimitHint] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const saveProfileSetup = useOnboardingStore((state) => state.saveProfileSetup);
  const existingProfile = useOnboardingStore((state) => state.candidateProfile);

  // Form selections
  const [selectedRole, setSelectedRole] = useState(existingProfile.role || 'Product & Project Management');
  const [selectedSeniority, setSelectedSeniority] = useState(existingProfile.seniority || 'Senior (5-8 yrs)');
  const [selectedStack, setSelectedStack] = useState<string[]>(
    existingProfile.techStack.length > 0
      ? existingProfile.techStack
      : ['Project Management', 'Product Strategy', 'Data Analysis']
  );
  const [selectedWorkMode, setSelectedWorkMode] = useState<'remote' | 'hybrid' | 'onsite'>(
    existingProfile.workMode || 'remote'
  );
  const [selectedLocation, setSelectedLocation] = useState<string>(
    existingProfile.targetLocation || 'Indonesia'
  );
  const [selectedCurrency, setSelectedCurrency] = useState<'IDR' | 'USD' | 'SGD' | 'EUR'>(
    existingProfile.salaryCurrency || 'IDR'
  );
  const [selectedSalary, setSelectedSalary] = useState(existingProfile.targetSalary || '');

  const roles = [
    'Product & Project Management',
    'Marketing, Brand & Growth',
    'UI/UX & Creative Design',
    'Sales & Business Development',
    'Finance, Accounting & Legal',
    'Human Resources & Operations',
    'Software & Technology',
    'Content & Communications',
  ];

  const seniorities = [
    'Junior (1-2 yrs)',
    'Mid-level (3-5 yrs)',
    'Senior (5-8 yrs)',
    'Lead / Staff (8+ yrs)',
  ];

  const skillOptions = [
    'Project Management',
    'Product Strategy',
    'Digital Marketing',
    'Data Analysis',
    'UI/UX Design',
    'Financial Modeling',
    'CRM & Sales Pipeline',
    'Brand & Creative Strategy',
    'Content Strategy',
    'People Operations & HR',
    'SEO & Growth Analytics',
    'Leadership & Strategy',
    'Business Development',
    'Python / SQL Data',
    'React / Mobile Tech',
  ];

  const workModes = [
    { id: 'remote', label: 'Full Remote', icon: Globe, desc: 'Anywhere in your timezone' },
    { id: 'hybrid', label: 'Hybrid Office', icon: Building2, desc: '1-3 days in office' },
    { id: 'onsite', label: 'On-site Office', icon: MapPin, desc: 'Dedicated HQ environment' },
  ];

  const locationOptions = [
    'Indonesia',
    'Jakarta',
    'Bandung',
    'Surabaya',
    'Singapore',
    'Remote / Worldwide',
  ];

  const currencyPresets: Record<
    'IDR' | 'USD' | 'SGD' | 'EUR',
    {
      periodLabel: string;
      period: 'monthly' | 'yearly';
      options: { label: string; min?: number }[];
    }
  > = {
    IDR: {
      period: 'monthly',
      periodLabel: 'TARGET MONTHLY BASE (IDR)',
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
      periodLabel: 'TARGET ANNUAL BASE (USD)',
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
      periodLabel: 'TARGET MONTHLY BASE (SGD)',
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
      periodLabel: 'TARGET ANNUAL BASE (EUR)',
      options: [
        { label: '€50k - €75k / yr', min: 50_000 },
        { label: '€75k - €105k / yr', min: 75_000 },
        { label: '€105k+ / yr', min: 105_000 },
        { label: 'Open / Flexible' },
      ],
    },
  };

  const activeCurrencyConfig = currencyPresets[selectedCurrency];

  const toggleStack = (tech: string) => {
    Haptics.selectionAsync().catch(() => {});
    if (selectedStack.includes(tech)) {
      if (selectedStack.length <= 1) {
        setSkillLimitHint('Select at least 1 core skill so Hunter can tailor job matches.');
        return;
      }
      setSkillLimitHint(null);
      setSelectedStack(selectedStack.filter((t) => t !== tech));
    } else {
      setSkillLimitHint(null);
      setSelectedStack([...selectedStack, tech]);
    }
  };

  const handleNext = async () => {
    if (isSaving) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (currentStep < 3) {
      setCurrentStep((prev) => prev + 1);
      return;
    }

    setIsSaving(true);
    const matchedSalaryOpt = activeCurrencyConfig.options.find((opt) => opt.label === selectedSalary);
    const isFlexibleSalary = !selectedSalary || selectedSalary === 'Open / Flexible';
    const profileData: Partial<CandidateProfile> = {
      role: selectedRole,
      seniority: selectedSeniority,
      techStack: selectedStack,
      workMode: selectedWorkMode,
      targetLocation: selectedLocation,
      targetSalary: isFlexibleSalary ? '' : selectedSalary,
      salaryCurrency: isFlexibleSalary ? undefined : selectedCurrency,
      salaryMin: matchedSalaryOpt?.min,
      salaryPeriod: isFlexibleSalary ? undefined : activeCurrencyConfig.period,
    };

    try {
      saveProfileSetup(profileData);
      const mergedProfile: CandidateProfile = {
        ...existingProfile,
        ...profileData,
      };
      const existingCvRes = await cvService.getProfile();
      const dto = buildCvProfileUpdateFromOnboarding(
        mergedProfile,
        existingCvRes.data
      );
      const updatedRes = await cvService.updateProfile(dto);
      queryClient.setQueryData(queryKeys.cv.profile(), updatedRes.data);
      queryClient.invalidateQueries({ queryKey: queryKeys.cv.documents() });
      queryClient.invalidateQueries({ queryKey: queryKeys.vacancies.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.pipeline.all });
    } catch {
      // Local onboarding store already persisted; avoid blocking workspace entry when offline
    } finally {
      useAuthStore.getState().clearProfileSetupNeeded();
      setIsSaving(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.replace('/');
    }
  };

  const handleBack = () => {
    if (isSaving) return;
    Haptics.selectionAsync().catch(() => {});
    setSkillLimitHint(null);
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
        {/* Stepper Header (Fixed 44px back slot keeps progress bar stable across steps) */}
        <View style={[styles.header, styles.contentColumn]}>
          <View style={styles.headerTopRow}>
            <View style={styles.backSlot}>
              {currentStep > 1 ? (
                <Pressable
                  onPress={handleBack}
                  disabled={isSaving}
                  style={({ pressed, focused }: any) => [
                    styles.backButton,
                    Platform.OS === 'web' && focused && styles.webFocusRing,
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
              style={({ pressed, focused }: any) => [
                styles.skipButton,
                Platform.OS === 'web' && focused && styles.webFocusRing,
                pressed && styles.pressedSoft,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Skip profile setup for now">
              <Text style={styles.skipButtonText}>Skip</Text>
            </Pressable>
          </View>
        </View>

        {/* Form Content Area */}
        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          <View style={styles.contentColumn}>
            {/* STEP 1: Target Role & Level */}
            {currentStep === 1 && (
              <View style={styles.stepSection}>
                <DisplayText style={styles.stepTitle}>What role are you targeting?</DisplayText>
                <Text style={styles.stepSubtitle}>
                  This calibrates your daily match radar and AI Hunter alerts.
                </Text>

                <Text style={styles.groupLabel}>PRIMARY FOCUS</Text>
                <View style={styles.chipGrid} accessibilityRole="radiogroup">
                  {roles.map((role) => (
                    <ChipOption
                      key={role}
                      label={role}
                      selected={selectedRole === role}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setSelectedRole(role);
                      }}
                    />
                  ))}
                </View>

                <Text style={[styles.groupLabel, { marginTop: 20 }]}>SENIORITY LEVEL</Text>
                <View style={styles.chipGrid} accessibilityRole="radiogroup">
                  {seniorities.map((level) => (
                    <ChipOption
                      key={level}
                      label={level}
                      selected={selectedSeniority === level}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setSelectedSeniority(level);
                      }}
                    />
                  ))}
                </View>
              </View>
            )}

            {/* STEP 2: Core Expertise & Skills */}
            {currentStep === 2 && (
              <View style={styles.stepSection}>
                <DisplayText style={styles.stepTitle}>Select your core expertise & skills</DisplayText>
                <Text style={styles.stepSubtitle}>
                  Tap the key competencies and tools you want your next opportunity to prioritize.
                </Text>

                <View style={styles.groupHeaderRow}>
                  <Text style={styles.groupLabelInline}>CORE SKILLS</Text>
                  <Text style={styles.selectionCounter}>
                    {selectedStack.length} selected · Min. 1
                  </Text>
                </View>

                {skillLimitHint ? (
                  <Text style={styles.skillLimitHint} accessibilityLiveRegion="polite">
                    {skillLimitHint}
                  </Text>
                ) : null}

                <View style={styles.chipGrid}>
                  {skillOptions.map((skill) => (
                    <ChipOption
                      key={skill}
                      label={skill}
                      variant="multi"
                      selected={selectedStack.includes(skill)}
                      onPress={() => toggleStack(skill)}
                    />
                  ))}
                </View>
              </View>
            )}

            {/* STEP 3: Work Preferences & Compensation */}
            {currentStep === 3 && (
              <View style={styles.stepSection}>
                <DisplayText style={styles.stepTitle}>How do you prefer to work?</DisplayText>
                <Text style={styles.stepSubtitle}>
                  JobHub automatically filters out positions that don&apos;t match your policy.
                </Text>

                <Text style={styles.groupLabel}>WORK ARRANGEMENT</Text>
                <View style={styles.cardOptionGroup} accessibilityRole="radiogroup">
                  {workModes.map((mode) => {
                    const isSelected = selectedWorkMode === mode.id;
                    const IconComp = mode.icon;
                    return (
                      <Pressable
                        key={mode.id}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setSelectedWorkMode(mode.id as any);
                        }}
                        style={({ pressed, focused }: any) => [
                          styles.modeCard,
                          isSelected ? styles.modeCardSelected : styles.modeCardUnselected,
                          Platform.OS === 'web' && focused && styles.webFocusRing,
                          pressed && styles.pressedSoft,
                        ]}
                        accessibilityRole="radio"
                        accessibilityLabel={mode.label}
                        accessibilityState={{ checked: isSelected }}>
                        <View style={styles.modeCardLeft}>
                          <View
                            style={[
                              styles.modeIconWrap,
                              isSelected ? styles.modeIconWrapSelected : styles.modeIconWrapUnselected,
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
                        {isSelected && (
                          <View style={styles.checkCircle}>
                            <Check size={14} color="#121212" strokeWidth={2.6} />
                          </View>
                        )}
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={[styles.groupLabel, { marginTop: 20 }]}>PREFERRED LOCATION</Text>
                <View style={styles.chipGrid} accessibilityRole="radiogroup">
                  {locationOptions.map((loc) => (
                    <ChipOption
                      key={loc}
                      label={loc}
                      selected={selectedLocation === loc}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setSelectedLocation(loc);
                      }}
                    />
                  ))}
                </View>

                <View style={[styles.groupHeaderRow, { marginTop: 20 }]}>
                  <Text style={styles.groupLabelInline}>{activeCurrencyConfig.periodLabel}</Text>
                  <View style={styles.currencyRow} accessibilityRole="radiogroup">
                    {(['IDR', 'USD', 'SGD', 'EUR'] as const).map((cur) => {
                      const active = selectedCurrency === cur;
                      return (
                        <Pressable
                          key={cur}
                          hitSlop={4}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            setSelectedCurrency(cur);
                            setSelectedSalary('');
                          }}
                          style={({ pressed, focused }: any) => [
                            styles.currencyChip,
                            active && styles.currencyChipActive,
                            Platform.OS === 'web' && focused && styles.webFocusRing,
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
            )}
          </View>
        </ScrollView>

        {/* Bottom Action Footer */}
        <View style={[styles.footer, styles.contentColumn]}>
          <Pressable
            onPress={handleNext}
            disabled={isSaving}
            style={({ pressed, focused }: any) => [
              styles.primaryButton,
              isSaving && styles.primaryButtonDisabled,
              Platform.OS === 'web' && focused && styles.webFocusRing,
              pressed && !isSaving && styles.primaryButtonPressed,
            ]}
            accessibilityRole="button"
            accessibilityState={{ busy: isSaving, disabled: isSaving }}
            accessibilityLabel={
              currentStep === 3 ? 'Finish and launch career gateway' : 'Continue to next step'
            }>
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Text style={styles.primaryButtonText}>
                  {currentStep === 3 ? 'Launch my career gateway' : 'Next step'}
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
    paddingHorizontal: 24,
    paddingTop: 16,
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

  /* Header */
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

  /* Scrollable Form Content */
  scrollArea: {
    flex: 1,
    minHeight: 0,
  },
  scrollContent: {
    paddingTop: 8,
    paddingBottom: 20,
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
    letterSpacing: 0.8,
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
    letterSpacing: 0.8,
  },
  selectionCounter: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5A5D54',
  },
  skillLimitHint: {
    fontSize: 12,
    fontWeight: '600',
    color: '#991B1B',
    marginBottom: 10,
  },

  /* Chips */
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
    fontSize: 14,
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

  /* Mode Cards */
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

  /* Footer */
  footer: {
    paddingTop: 14,
    paddingBottom: 6,
    borderTopWidth: 1,
    borderTopColor: Colors.light.border,
    backgroundColor: Colors.light.card,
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
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  webFocusRing: Platform.select({
    web: {
      outlineWidth: 2,
      outlineColor: '#121212',
      outlineStyle: 'solid',
      outlineOffset: 2,
    } as any,
    default: {},
  }),
});
