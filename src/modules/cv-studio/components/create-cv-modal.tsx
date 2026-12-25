import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Lock, Search, X } from 'lucide-react-native';
import { AdaptiveModal } from '@/components/organisms/adaptive-modal';
import { Body, Heading, Label, TextInput } from '@/components/atoms/typography';
import { Colors, ControlPresets, Radius } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { ApiRequestError, extractApiErrorMessage } from '@/services/api/api-client';
import { useJobs } from '@/modules/vacancies';
import { vacanciesService } from '@/modules/vacancies/vacancies.service';
import { usePipeline } from '@/modules/pipeline';
import { useCreateBaseCv, useTailorCv } from '../cv-documents.hooks';
import type {
  CvDocument,
  CvEntitlements,
  TailorCvOutcome,
  WorkModelType,
} from '../cv.types';

export interface CreateCvModalProps {
  visible: boolean;
  baseCvs: CvDocument[];
  entitlements: CvEntitlements;
  activeBaseCount: number;
  initialMode?: 'tailor' | 'base';
  initialSourceCvId?: string;
  initialVacancyId?: string;
  initialVacancyLabel?: string;
  initialAuditId?: string;
  onClose: () => void;
  onCreated: (doc: CvDocument) => void;
}

const WORK_MODELS: WorkModelType[] = ['Remote', 'Hybrid', 'On-Site'];

const STAGE_PRIORITY: Record<string, number> = {
  shortlisted: 0,
  scouted: 1,
  applied: 2,
  interviewing: 3,
  offered: 4,
  rejected: 5,
};

const TRACKED_STAGE_LABEL: Record<string, string> = {
  shortlisted: 'Shortlist',
  scouted: 'Scouted',
  applied: 'Applied',
  interviewing: 'Interview',
  offered: 'Offer',
  rejected: 'Closed',
};

export function CreateCvModal(props: CreateCvModalProps) {
  if (!props.visible) return null;
  return <CreateCvModalBody {...props} />;
}

function CreateCvModalBody({
  visible,
  baseCvs,
  entitlements,
  activeBaseCount,
  initialMode,
  initialSourceCvId,
  initialVacancyId,
  initialVacancyLabel,
  initialAuditId,
  onClose,
  onCreated,
}: CreateCvModalProps) {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useResponsive();
  const [mode, setMode] = useState<'tailor' | 'base'>(initialMode ?? 'tailor');
  const { jobs, isLoading: isLoadingJobs } = useJobs('all', {
    ignoreFilters: true,
    enabled: visible,
  });
  const { allItems: pipelineItems } = usePipeline();
  const createBase = useCreateBaseCv();
  const tailorCv = useTailorCv();

  const [vacancyQuery, setVacancyQuery] = useState('');
  const [debouncedVacancyQuery, setDebouncedVacancyQuery] = useState('');
  const [selectedVacancyId, setSelectedVacancyId] = useState<string>(initialVacancyId ?? '');
  const resolvedInitialSource =
    (initialSourceCvId && baseCvs.some((d) => d.id === initialSourceCvId)
      ? initialSourceCvId
      : '') ||
    baseCvs.find((d) => d.isPrimary)?.id ||
    baseCvs[0]?.id ||
    '';
  const [sourceCvId, setSourceCvId] = useState<string>(resolvedInitialSource);
  const [instructions, setInstructions] = useState('');
  const [tailorResult, setTailorResult] = useState<TailorCvOutcome | null>(null);
  const [isInsufficientCredits, setIsInsufficientCredits] = useState(false);

  const [cloneSourceId, setCloneSourceId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [workplaces, setWorkplaces] = useState<WorkModelType[]>([]);
  const [salaryFloor, setSalaryFloor] = useState('');
  const [includeInMatching, setIncludeInMatching] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = vacancyQuery.trim();
    const timer = setTimeout(() => {
      setDebouncedVacancyQuery(trimmed);
    }, 220);
    return () => clearTimeout(timer);
  }, [vacancyQuery]);

  const { data: searchedJobs = [], isFetching: isSearchingVacancies } = useQuery({
    queryKey: ['cv-tailor', 'vacancies', debouncedVacancyQuery],
    queryFn: async () =>
      (await vacanciesService.getAll({ search: debouncedVacancyQuery, limit: 15 })).data,
    enabled: visible && mode === 'tailor' && debouncedVacancyQuery.length >= 2,
    staleTime: 30_000,
  });

  const trackedEntries = useMemo(() => {
    const sorted = [...pipelineItems].sort((a, b) => {
      const rankDiff = (STAGE_PRIORITY[a.stage] ?? 9) - (STAGE_PRIORITY[b.stage] ?? 9);
      if (rankDiff !== 0) return rankDiff;
      return b.updatedAt - a.updatedAt;
    });
    return sorted.map((item) => ({
      job: item.job,
      stageLabel: TRACKED_STAGE_LABEL[item.stage] ?? 'Tracked',
    }));
  }, [pipelineItems]);

  const trackedStageMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of trackedEntries) {
      map.set(entry.job.id, entry.stageLabel);
    }
    return map;
  }, [trackedEntries]);

  const trackedIdSet = useMemo(
    () => new Set(trackedEntries.map((entry) => entry.job.id)),
    [trackedEntries],
  );

  const displayedJobs =
    debouncedVacancyQuery.length >= 2 ? searchedJobs : jobs.slice(0, 12);
  const isBusyVacancies =
    debouncedVacancyQuery.length >= 2 ? isSearchingVacancies : isLoadingJobs;

  const quotaReached = activeBaseCount >= entitlements.maxBaseCvs;
  const effectiveVacancyId = selectedVacancyId || '';
  const selectedJobMatch =
    trackedEntries.find((e) => e.job.id === effectiveVacancyId)?.job ??
    jobs.find((j) => j.id === effectiveVacancyId) ??
    searchedJobs.find((j) => j.id === effectiveVacancyId) ??
    null;
  const { data: fetchedSelectedJob } = useQuery({
    queryKey: ['cv-tailor', 'vacancy-detail', effectiveVacancyId],
    queryFn: async () => (await vacanciesService.getById(effectiveVacancyId)).data,
    enabled:
      visible &&
      mode === 'tailor' &&
      Boolean(effectiveVacancyId) &&
      !selectedJobMatch &&
      !(effectiveVacancyId === initialVacancyId && initialVacancyLabel),
    staleTime: 60_000,
  });

  const pinnedJob = (() => {
    if (!effectiveVacancyId) return null;
    if (selectedJobMatch) return selectedJobMatch;
    if (fetchedSelectedJob) return fetchedSelectedJob;
    const fallbackRaw =
      effectiveVacancyId === initialVacancyId && initialVacancyLabel
        ? initialVacancyLabel
        : `Vacancy #${effectiveVacancyId}`;
    const [fallbackTitle, fallbackCompany = ''] = fallbackRaw.split(' @ ');
    return {
      id: effectiveVacancyId,
      title: fallbackTitle.trim(),
      company: fallbackCompany.trim(),
    } as (typeof displayedJobs)[number];
  })();

  const { trackedSectionJobs, otherSectionJobs } = useMemo(() => {
    const queryLower = debouncedVacancyQuery.toLowerCase();
    const filteredTracked =
      queryLower.length >= 2
        ? trackedEntries
            .filter(
              (entry) =>
                entry.job.title.toLowerCase().includes(queryLower) ||
                entry.job.company.toLowerCase().includes(queryLower),
            )
            .map((entry) => entry.job)
        : trackedEntries.map((entry) => entry.job);

    const trackedIds = new Set(filteredTracked.map((j) => j.id));
    const others = displayedJobs.filter(
      (j) => !trackedIds.has(j.id) && !(queryLower.length < 2 && trackedIdSet.has(j.id)),
    );

    if (pinnedJob) {
      if (trackedIdSet.has(pinnedJob.id)) {
        return {
          trackedSectionJobs: [
            pinnedJob,
            ...filteredTracked.filter((j) => j.id !== pinnedJob.id),
          ],
          otherSectionJobs: others.filter((j) => j.id !== pinnedJob.id),
        };
      }
      return {
        trackedSectionJobs: filteredTracked,
        otherSectionJobs: [
          pinnedJob,
          ...others.filter((j) => j.id !== pinnedJob.id),
        ],
      };
    }

    return {
      trackedSectionJobs: filteredTracked,
      otherSectionJobs: others,
    };
  }, [debouncedVacancyQuery, displayedJobs, pinnedJob, trackedEntries, trackedIdSet]);

  const handleDismiss = () => {
    if (tailorResult) {
      onCreated(tailorResult.cvDocument);
    }
    onClose();
  };

  const toggleWorkplace = (wm: WorkModelType) => {
    setWorkplaces((prev) =>
      prev.includes(wm) ? prev.filter((item) => item !== wm) : [...prev, wm]
    );
  };

  const handleTailor = async () => {
    setErrorText(null);
    setIsInsufficientCredits(false);
    if (!effectiveVacancyId) {
      setErrorText('Select a target vacancy to tailor for.');
      return;
    }
    const auditMatchesTarget =
      Boolean(initialAuditId) &&
      effectiveVacancyId === (initialVacancyId ?? '') &&
      sourceCvId === resolvedInitialSource;
    try {
      const outcome = await tailorCv.mutateAsync({
        vacancyId: effectiveVacancyId,
        sourceCvId: sourceCvId || undefined,
        auditId: auditMatchesTarget ? initialAuditId : undefined,
        customInstructions: instructions.trim() || undefined,
      });
      setTailorResult(outcome);
    } catch (err) {
      setIsInsufficientCredits(err instanceof ApiRequestError && err.status === 402);
      setErrorText(extractApiErrorMessage(err, 'Could not tailor CV right now.'));
    }
  };

  const handleCreateBase = async () => {
    setErrorText(null);
    if (!title.trim() || !targetRole.trim()) {
      setErrorText('Enter a CV title and target role.');
      return;
    }
    const parsedSalary = Number(salaryFloor.replace(/[^\d]/g, ''));
    const cloneSource = cloneSourceId
      ? baseCvs.find((d) => d.id === cloneSourceId)
      : undefined;
    try {
      const created = await createBase.mutateAsync({
        title: title.trim(),
        targetRole: targetRole.trim(),
        workplaceTypesOverride: workplaces.length > 0 ? workplaces : undefined,
        salaryMinOverride: parsedSalary > 0 ? parsedSalary : undefined,
        includeInMatching: entitlements.multiCvMatching ? includeInMatching : false,
        ...(cloneSource
          ? {
              headline: cloneSource.headline,
              summary: cloneSource.summary,
              skills: cloneSource.skills,
              hardSkills: cloneSource.hardSkills,
              softSkills: cloneSource.softSkills,
              experiences: cloneSource.experiences,
              projects: cloneSource.projects,
              organizations: cloneSource.organizations,
              education: cloneSource.education,
              certifications: cloneSource.certifications,
            }
          : {}),
      });
      onCreated(created);
      onClose();
    } catch (err) {
      setErrorText(extractApiErrorMessage(err, 'Could not create role CV.'));
    }
  };

  return (
    <AdaptiveModal
      visible={visible}
      onClose={handleDismiss}
      maxWidth={560}
      accessibilityLabel="Close new CV modal"
      contentStyle={isDesktop ? styles.modalSurfaceDesktop : styles.modalSurfaceMobile}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.kav}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Heading style={styles.title}>New CV</Heading>
            <Pressable
              onPress={handleDismiss}
              style={(state) => [
                styles.closeBtn,
                state.pressed && styles.pressedFade,
                Platform.OS === 'web' && (state as { focused?: boolean }).focused
                  ? styles.webFocusRing
                  : null,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Close modal"
            >
              <X size={18} color="#121212" />
            </Pressable>
          </View>

          <View style={styles.modeTabs}>
            <Pressable
              onPress={() => {
                setMode('tailor');
                setErrorText(null);
              }}
              style={(state) => [
                styles.modeTab,
                mode === 'tailor' && styles.modeTabActive,
                state.pressed && styles.pressedFade,
                Platform.OS === 'web' && (state as { focused?: boolean }).focused
                  ? styles.webFocusRing
                  : null,
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === 'tailor' }}
            >
              <Label
                style={[
                  styles.modeTabText,
                  mode === 'tailor' && styles.modeTabTextActive,
                ]}
              >
                Tailor with AI
              </Label>
            </Pressable>
            <Pressable
              onPress={() => {
                setMode('base');
                setErrorText(null);
              }}
              style={(state) => [
                styles.modeTab,
                mode === 'base' && styles.modeTabActive,
                state.pressed && styles.pressedFade,
                Platform.OS === 'web' && (state as { focused?: boolean }).focused
                  ? styles.webFocusRing
                  : null,
              ]}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === 'base' }}
            >
              <Label
                style={[
                  styles.modeTabText,
                  mode === 'base' && styles.modeTabTextActive,
                ]}
              >
                New Role CV
              </Label>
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
                {isInsufficientCredits ? (
                  <Pressable
                    onPress={() => {
                      onClose();
                      router.push('/billing' as any);
                    }}
                    accessibilityRole="button"
                    style={(state) => [styles.chip, styles.chipActive, { alignSelf: 'flex-start', marginTop: 8 }, state.pressed && styles.pressedFade]}
                  >
                    <Label style={[styles.chipText, styles.chipTextActive]}>Top up in Billing</Label>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {mode === 'tailor' ? (
              tailorResult ? (
                <View style={styles.resultBox}>
                  <Heading style={styles.resultTitle}>
                    Tailored CV ready ({tailorResult.atsBefore.score}% to{' '}
                    {tailorResult.atsAfter.score}%)
                  </Heading>
                  {tailorResult.report.rationale ? (
                    <Body style={styles.helperText}>{tailorResult.report.rationale}</Body>
                  ) : null}
                  {tailorResult.report.suggestedSkillsToConfirm.length > 0 ? (
                    <Body style={styles.helperText}>
                      Skills to confirm manually:{' '}
                      {tailorResult.report.suggestedSkillsToConfirm.join(', ')}
                    </Body>
                  ) : null}
                  {tailorResult.report.unverifiedClaims.length > 0 ? (
                    <Body style={styles.warnText}>
                      Review numbers before applying:{' '}
                      {tailorResult.report.unverifiedClaims.join(', ')}
                    </Body>
                  ) : null}
                </View>
              ) : (
                <>
                  <Body style={styles.helperText}>
                    Creates a verified copy grounded in your base CV. Requires at least 25 AI credits; bills actual usage only.
                  </Body>

                  <Label style={styles.fieldLabel}>Source Role CV</Label>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipRow}
                  >
                    {baseCvs.map((cv) => {
                      const active = (sourceCvId || baseCvs[0]?.id) === cv.id;
                      return (
                        <Pressable
                          key={cv.id}
                          onPress={() => setSourceCvId(cv.id)}
                          style={(state) => [
                            styles.chip,
                            active && styles.chipActive,
                            state.pressed && styles.pressedFade,
                            Platform.OS === 'web' && (state as { focused?: boolean }).focused
                              ? styles.webFocusRing
                              : null,
                          ]}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                        >
                          <Label style={[styles.chipText, active && styles.chipTextActive]}>
                            {cv.title}
                          </Label>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  <Label style={styles.fieldLabel}>Target Vacancy</Label>
                  <View style={styles.searchBox}>
                    <Search size={15} color="#5A5D54" />
                    <TextInput
                      value={vacancyQuery}
                      onChangeText={setVacancyQuery}
                      placeholder="Search role or company..."
                      placeholderTextColor="#5A5D54"
                      style={styles.searchInput}
                      accessibilityLabel="Search target vacancy"
                    />
                    {vacancyQuery.length > 0 ? (
                      <Pressable
                        onPress={() => setVacancyQuery('')}
                        style={styles.clearBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Clear vacancy search"
                      >
                        <X size={14} color="#5A5D54" />
                      </Pressable>
                    ) : null}
                  </View>

                  <View style={styles.vacancyList}>
                    {isBusyVacancies &&
                    trackedSectionJobs.length === 0 &&
                    otherSectionJobs.length === 0 ? (
                      <View style={styles.emptyVacancyBox}>
                        <ActivityIndicator size="small" color="#121212" />
                        <Body style={styles.helperText}>Searching openings...</Body>
                      </View>
                    ) : trackedSectionJobs.length === 0 &&
                      otherSectionJobs.length === 0 ? (
                      <View style={styles.emptyVacancyBox}>
                        <Body style={styles.helperText}>
                          No matching vacancies found. Try another keyword.
                        </Body>
                      </View>
                    ) : (
                      <>
                        {trackedSectionJobs.length > 0 ? (
                          <View style={styles.vacancyGroup}>
                            <Label style={styles.vacancyGroupLabel}>
                              FROM YOUR TRACKER
                            </Label>
                            {trackedSectionJobs.map((job) => {
                              const active = effectiveVacancyId === job.id;
                              const stageLabel = trackedStageMap.get(job.id);
                              return (
                                <Pressable
                                  key={`tracked-${job.id}`}
                                  onPress={() => setSelectedVacancyId(job.id)}
                                  style={(state) => [
                                    styles.vacancyRow,
                                    active && styles.vacancyRowActive,
                                    state.pressed && styles.pressedFade,
                                    Platform.OS === 'web' &&
                                    (state as { focused?: boolean }).focused
                                      ? styles.webFocusRing
                                      : null,
                                  ]}
                                  accessibilityRole="button"
                                  accessibilityState={{ selected: active }}
                                >
                                  <View style={styles.vacancyRowTop}>
                                    <Body
                                      numberOfLines={1}
                                      style={[
                                        styles.vacancyTitle,
                                        styles.vacancyTitleFlex,
                                        active && styles.vacancyTitleActive,
                                      ]}
                                    >
                                      {job.title}
                                    </Body>
                                    {stageLabel ? (
                                      <View style={styles.trackedStagePill}>
                                        <Label style={styles.trackedStagePillText}>
                                          {stageLabel}
                                        </Label>
                                      </View>
                                    ) : null}
                                  </View>
                                  {job.company ? (
                                    <Body numberOfLines={1} style={styles.vacancyCompany}>
                                      {job.company}
                                    </Body>
                                  ) : null}
                                </Pressable>
                              );
                            })}
                          </View>
                        ) : debouncedVacancyQuery.length < 2 ? (
                          <Body style={styles.trackerEmptyHint}>
                            Save roles from Match Deck or Explore to prioritize them here, or pick an opening below.
                          </Body>
                        ) : null}

                        {otherSectionJobs.length > 0 ? (
                          <View style={styles.vacancyGroup}>
                            <Label style={styles.vacancyGroupLabel}>
                              {trackedSectionJobs.length > 0
                                ? 'MORE OPENINGS'
                                : 'ALL OPENINGS'}
                            </Label>
                            {otherSectionJobs.map((job) => {
                              const active = effectiveVacancyId === job.id;
                              return (
                                <Pressable
                                  key={job.id}
                                  onPress={() => setSelectedVacancyId(job.id)}
                                  style={(state) => [
                                    styles.vacancyRow,
                                    active && styles.vacancyRowActive,
                                    state.pressed && styles.pressedFade,
                                    Platform.OS === 'web' &&
                                    (state as { focused?: boolean }).focused
                                      ? styles.webFocusRing
                                      : null,
                                  ]}
                                  accessibilityRole="button"
                                  accessibilityState={{ selected: active }}
                                >
                                  <Body
                                    numberOfLines={1}
                                    style={[
                                      styles.vacancyTitle,
                                      active && styles.vacancyTitleActive,
                                    ]}
                                  >
                                    {job.title}
                                  </Body>
                                  {job.company ? (
                                    <Body numberOfLines={1} style={styles.vacancyCompany}>
                                      {job.company}
                                    </Body>
                                  ) : null}
                                </Pressable>
                              );
                            })}
                          </View>
                        ) : null}
                      </>
                    )}
                  </View>

                  <Label style={styles.fieldLabel}>Focus Instruction (optional)</Label>
                  <TextInput
                    value={instructions}
                    onChangeText={setInstructions}
                    placeholder="e.g. Emphasize backend latency & PostgreSQL tuning"
                    placeholderTextColor="#5A5D54"
                    maxLength={400}
                    style={styles.input}
                  />
                </>
              )
            ) : quotaReached ? (
              <View style={styles.quotaBox}>
                <Lock size={18} color="#121212" />
                <Heading style={styles.resultTitle}>
                  Role CV limit reached ({activeBaseCount}/{entitlements.maxBaseCvs})
                </Heading>
                <Body style={[styles.helperText, styles.centeredText]}>
                  Upgrade to Pro to keep up to 5 distinct Role CVs with multi-CV matching, or use AI Tailor for any job using credits.
                </Body>
              </View>
            ) : (
              <>
                <Label style={styles.fieldLabel}>CV Title</Label>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g. Barista CV or Software Engineer CV"
                  placeholderTextColor="#5A5D54"
                  style={styles.input}
                />

                <Label style={styles.fieldLabel}>Target Role</Label>
                <TextInput
                  value={targetRole}
                  onChangeText={setTargetRole}
                  placeholder="e.g. Barista"
                  placeholderTextColor="#5A5D54"
                  style={styles.input}
                />

                {baseCvs.length > 0 ? (
                  <>
                    <Label style={styles.fieldLabel}>Start from existing CV</Label>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.chipRow}
                    >
                      <Pressable
                        onPress={() => setCloneSourceId('')}
                        style={(state) => [
                          styles.chip,
                          cloneSourceId === '' && styles.chipActive,
                          state.pressed && styles.pressedFade,
                          Platform.OS === 'web' && (state as { focused?: boolean }).focused
                            ? styles.webFocusRing
                            : null,
                        ]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: cloneSourceId === '' }}
                      >
                        <Label
                          style={[
                            styles.chipText,
                            cloneSourceId === '' && styles.chipTextActive,
                          ]}
                        >
                          Start blank
                        </Label>
                      </Pressable>
                      {baseCvs.map((cv) => {
                        const active = cloneSourceId === cv.id;
                        return (
                          <Pressable
                            key={cv.id}
                            onPress={() => setCloneSourceId(cv.id)}
                            style={(state) => [
                              styles.chip,
                              active && styles.chipActive,
                              state.pressed && styles.pressedFade,
                              Platform.OS === 'web' && (state as { focused?: boolean }).focused
                                ? styles.webFocusRing
                                : null,
                            ]}
                            accessibilityRole="button"
                            accessibilityState={{ selected: active }}
                          >
                            <Label style={[styles.chipText, active && styles.chipTextActive]}>
                              {cv.title}
                            </Label>
                          </Pressable>
                        );
                      })}
                    </ScrollView>
                  </>
                ) : null}

                <Label style={styles.fieldLabel}>Preferred Workplace (optional override)</Label>
                <View style={styles.chipWrap}>
                  {WORK_MODELS.map((wm) => {
                    const active = workplaces.includes(wm);
                    return (
                      <Pressable
                        key={wm}
                        onPress={() => toggleWorkplace(wm)}
                        style={(state) => [
                          styles.chip,
                          active && styles.chipActive,
                          state.pressed && styles.pressedFade,
                          Platform.OS === 'web' && (state as { focused?: boolean }).focused
                            ? styles.webFocusRing
                            : null,
                        ]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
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
                  placeholder="e.g. 5000000"
                  placeholderTextColor="#5A5D54"
                  style={styles.input}
                />

                {entitlements.multiCvMatching ? (
                  <Pressable
                    onPress={() => setIncludeInMatching((v) => !v)}
                    style={(state) => [
                      styles.toggleRow,
                      state.pressed && styles.pressedFade,
                      Platform.OS === 'web' && (state as { focused?: boolean }).focused
                        ? styles.webFocusRing
                        : null,
                    ]}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: includeInMatching }}
                  >
                    <Body style={styles.toggleLabel}>Include in Match Deck & Explore</Body>
                    <Label style={styles.toggleState}>
                      {includeInMatching ? 'ON' : 'OFF'}
                    </Label>
                  </Pressable>
                ) : null}
              </>
            )}
          </ScrollView>

          <View
            style={[
              styles.footer,
              { paddingBottom: Math.max(insets.bottom + 12, 16) },
            ]}
          >
            {mode === 'tailor' ? (
              tailorResult ? (
                <Pressable
                  onPress={() => {
                    onCreated(tailorResult.cvDocument);
                    onClose();
                  }}
                  style={(state) => [
                    styles.primaryBtn,
                    state.pressed && styles.pressedFade,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
                  ]}
                  accessibilityRole="button"
                >
                  <Label style={styles.primaryBtnText}>Open Tailored CV</Label>
                </Pressable>
              ) : (
                <Pressable
                  onPress={handleTailor}
                  disabled={tailorCv.isPending || baseCvs.length === 0 || !effectiveVacancyId}
                  style={(state) => [
                    styles.primaryBtn,
                    (tailorCv.isPending || baseCvs.length === 0 || !effectiveVacancyId) &&
                      styles.disabled,
                    state.pressed && styles.pressedFade,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{
                    disabled: tailorCv.isPending || baseCvs.length === 0 || !effectiveVacancyId,
                  }}
                >
                  {tailorCv.isPending ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Label style={styles.primaryBtnText}>Generate Tailored CV</Label>
                  )}
                </Pressable>
              )
            ) : quotaReached ? (
              <Pressable
                onPress={() => {
                  onClose();
                  router.push('/billing' as any);
                }}
                style={(state) => [
                  styles.primaryBtn,
                  state.pressed && styles.pressedFade,
                  Platform.OS === 'web' && (state as { focused?: boolean }).focused
                    ? styles.webFocusRing
                    : null,
                ]}
                accessibilityRole="button"
              >
                <Label style={styles.primaryBtnText}>View Pro Plans</Label>
              </Pressable>
            ) : (
              <Pressable
                onPress={handleCreateBase}
                disabled={createBase.isPending}
                style={(state) => [
                  styles.primaryBtn,
                  createBase.isPending && styles.disabled,
                  state.pressed && styles.pressedFade,
                  Platform.OS === 'web' && (state as { focused?: boolean }).focused
                    ? styles.webFocusRing
                    : null,
                ]}
                accessibilityRole="button"
                accessibilityState={{ disabled: createBase.isPending }}
              >
                {createBase.isPending ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Label style={styles.primaryBtnText}>Create Role CV</Label>
                )}
              </Pressable>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </AdaptiveModal>
  );
}

const styles = StyleSheet.create({
  modalSurfaceDesktop: {
    height: 680,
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
  modeTabs: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 3,
    borderRadius: Radius.full,
    backgroundColor: '#EAEFE2',
    gap: 4,
  },
  modeTab: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.full,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  modeTabActive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
  },
  modeTabText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#5A5D54',
  },
  modeTabTextActive: {
    color: '#121212',
    fontWeight: '700',
  },
  body: {
    flex: 1,
    minHeight: 0,
  },
  bodyContent: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    gap: 10,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.light.border,
    backgroundColor: '#FFFFFF',
  },
  helperText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: '#5A5D54',
  },
  centeredText: {
    textAlign: 'center',
  },
  warnText: {
    fontSize: 12,
    lineHeight: 17,
    color: '#92400E',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#121212',
    marginTop: 4,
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
  searchBox: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    backgroundColor: '#FAFBF7',
  },
  searchInput: {
    flex: 1,
    minHeight: 40,
    fontSize: 13.5,
    color: '#121212',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null),
  },
  clearBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: 13,
    borderRadius: Radius.full,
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
  vacancyList: {
    gap: 10,
  },
  vacancyGroup: {
    gap: 6,
  },
  vacancyGroupLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#5A5D54',
    marginTop: 2,
  },
  trackerEmptyHint: {
    fontSize: 12,
    lineHeight: 17,
    color: '#5A5D54',
  },
  vacancyRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  vacancyTitleFlex: {
    flex: 1,
  },
  trackedStagePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.full,
    backgroundColor: '#EFFCD3',
    borderWidth: 1,
    borderColor: '#98DA18',
    flexShrink: 0,
  },
  trackedStagePillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#2F4F00',
  },
  emptyVacancyBox: {
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.light.border,
    backgroundColor: '#FAFBF7',
    alignItems: 'center',
    gap: 6,
  },
  vacancyRow: {
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    gap: 2,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  vacancyRowActive: {
    backgroundColor: '#EFFCD3',
    borderColor: '#121212',
  },
  vacancyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#121212',
  },
  vacancyTitleActive: {
    color: '#121212',
  },
  vacancyCompany: {
    fontSize: 11.5,
    color: '#5A5D54',
  },
  toggleRow: {
    minHeight: 44,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#F5F7F1',
    marginTop: 4,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  toggleLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#121212',
  },
  toggleState: {
    fontSize: 11,
    fontWeight: '800',
    color: '#2F4F00',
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
  disabled: {
    opacity: 0.55,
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
  resultBox: {
    gap: 10,
    paddingVertical: 8,
  },
  resultTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#121212',
  },
  quotaBox: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 24,
  },
  pressedFade: {
    opacity: 0.8,
  },
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 2,
  } as any,
});
