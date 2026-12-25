import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AlertCircle, ArrowRight, Search } from 'lucide-react-native';
import { Colors, Layout, Radius } from '@/constants/theme';
import { useDockClearance } from '@/components/organisms/floating-dock';
import { WorkspaceHeader } from '@/components/organisms/workspace-header';
import { useResponsive } from '@/hooks/use-responsive';
import { Body, Heading, Label, Text } from '@/components/atoms/typography';
import { CompanyLogo } from '@/components/atoms/company-logo';
import { useCandidateProfile, useCvHealth } from '@/modules/cv-studio';
import { usePipeline } from '@/modules/pipeline';
import {
  buildJobMatchScoreMap,
  CareerPulseCard,
  computeJobMatchScore,
  DailyMatchHeroBanner,
  DailyMatchModal,
  DossierReadinessCard,
  ExploreHeader,
  JobDetailModal,
  useDailyMatchDeck,
  useJobs,
  useVacanciesStore,
  type Job,
} from '@/modules/vacancies';
import { useAuth } from '@/modules/auth';

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function HomeScreen() {
  const { isDesktop, isTablet, isTabletUp, gutter, contentWidth } = useResponsive();
  const isSplitDesktop = isDesktop && contentWidth >= 880;
  const dockClearance = useDockClearance(undefined, 28);

  const { isAuthenticated, user } = useAuth();
  const passedJobIds = useVacanciesStore(s => s.passedJobIds);

  const { jobs, isLoading, error, refresh } = useJobs('all', {
    ignoreFilters: true,
    enabled: isAuthenticated,
  });
  const [activeJob, setActiveJob] = useState<Job | null>(null);
  const { profile, refresh: refreshProfile } = useCandidateProfile();
  const cvHealth = useCvHealth(profile);
  const {
    allItems,
    countsByStage,
    getAll: refreshPipeline,
  } = usePipeline();

  const [isDailyMatchVisible, setIsDailyMatchVisible] = useState(false);
  const dailyDeck = useDailyMatchDeck(undefined, isAuthenticated);
  const quotaReached = Boolean(dailyDeck.quota && dailyDeck.quota.remainingToday <= 0);
  const isInitialLoading =
    (isLoading || dailyDeck.isLoading) && jobs.length === 0 && dailyDeck.items.length === 0;

  const unreviewedJobs = useMemo(() => {
    const trackedIds = new Set(allItems.map(item => item.job.id));
    const passedIds = new Set(passedJobIds);
    // Do not bypass server daily quota by falling back to Explore jobs when today's quota is exhausted.
    if (dailyDeck.quota && dailyDeck.quota.remainingToday <= 0) {
      return [];
    }
    const source = dailyDeck.items.length > 0 ? dailyDeck.items : jobs;
    return source.filter(job => !trackedIds.has(job.id) && !passedIds.has(job.id));
  }, [allItems, dailyDeck.items, dailyDeck.quota, jobs, passedJobIds]);

  const candidateName = user?.name || profile?.fullName || 'Candidate';
  const topJob = unreviewedJobs[0];
  const topScore =
    typeof topJob?.matchMeta?.score === 'number' && topJob.matchMeta.score > 0
      ? topJob.matchMeta.score
      : computeJobMatchScore(topJob, profile);
  const matchScores = useMemo(() => {
    const base = buildJobMatchScoreMap(unreviewedJobs, profile);
    for (const j of unreviewedJobs) {
      if (typeof j.matchMeta?.score === 'number' && j.matchMeta.score > 0) {
        base[j.id] = j.matchMeta.score;
      }
    }
    return base;
  }, [unreviewedJobs, profile]);
  const curatedOpenings = useMemo(() => {
    const list = unreviewedJobs.length > 1 ? unreviewedJobs.slice(1, 5) : unreviewedJobs.slice(0, 4);
    return list;
  }, [unreviewedJobs]);
  const scoutedCount = countsByStage.scouted ?? 0;
  const nextInterviewItem = allItems.find(item => item.stage === 'interviewing');

  const handleRefresh = () => {
    Promise.all([
      refresh(),
      dailyDeck.refresh(),
      refreshProfile(),
      refreshPipeline(undefined, { silent: true }),
    ]).catch(() => {});
  };

  const greetingTitle = `${getTimeGreeting()}, ${candidateName}`;
  const headerSubtitle =
    unreviewedJobs.length > 0
      ? `${unreviewedJobs.length} curated ${unreviewedJobs.length === 1 ? 'role' : 'roles'} ready for review`
      : 'Your daily workspace overview';

  const searchShortcutBtn = (
    <Pressable
      onPress={() => router.push('/explore')}
      accessibilityRole="button"
      accessibilityLabel="Explore all job openings"
      style={state => [
        styles.exploreHeaderBtn,
        process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
          ? styles.exploreHeaderBtnHover
          : null,
        state.pressed && styles.pressedFade,
        Platform.OS === 'web' && (state as { focused?: boolean }).focused
          ? styles.webFocusRing
          : null,
      ]}>
      <Search size={15} color="#121212" strokeWidth={2.2} />
      <Label style={styles.exploreHeaderBtnText}>Browse Jobs</Label>
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: dockClearance }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={handleRefresh}
            tintColor="#121212"
            colors={['#121212']}
          />
        }>
        <View
          style={[
            styles.contentWrapper,
            isTablet && styles.contentWrapperWide,
            isDesktop && styles.contentWrapperWorkspace,
            isTabletUp && { paddingHorizontal: gutter },
          ]}>
          {/* 1. Header: Unified WorkspaceHeader on Tablet/Desktop, Candidate Greeting on Mobile */}
          {isTabletUp ? (
            <WorkspaceHeader
              eyebrow="CAREER WORKSPACE"
              title={greetingTitle}
              subtitle={headerSubtitle}
              rightAccessory={searchShortcutBtn}
            />
          ) : (
            <ExploreHeader
              candidateName={candidateName}
              onOpenSearch={() => router.push('/explore')}
            />
          )}

          {/* 2. Loading, Error, Empty, or Dashboard Content */}
          {isInitialLoading ? (
            <View style={[styles.stateBox, isTabletUp && styles.flushCard]} accessibilityLiveRegion="polite">
              <ActivityIndicator size="small" color="#121212" />
              <Body style={styles.stateBody}>Loading curated opportunities...</Body>
            </View>
          ) : error && jobs.length === 0 ? (
            <View style={[styles.stateBox, isTabletUp && styles.flushCard]} accessibilityLiveRegion="polite">
              <AlertCircle size={22} color="#991B1B" />
              <Heading style={styles.stateTitle}>Unable to load opportunities</Heading>
              <Body style={styles.stateBody}>{error}</Body>
              <Pressable
                onPress={handleRefresh}
                style={state => [
                  styles.retryBtn,
                  state.pressed && styles.pressedFade,
                  Platform.OS === 'web' && (state as { focused?: boolean }).focused
                    ? styles.webFocusRing
                    : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Retry loading opportunities">
                <Label style={styles.retryBtnText}>RETRY</Label>
              </Pressable>
            </View>
          ) : isSplitDesktop ? (
            <View style={styles.desktopWorkspaceRow}>
              <View style={styles.desktopPrimaryCol}>
                <DailyMatchHeroBanner
                  topJob={topJob}
                  profile={profile}
                  count={unreviewedJobs.length}
                  topScore={topScore}
                  quotaReached={quotaReached}
                  containerStyle={styles.flushCard}
                  onInspectTopJob={() => topJob && setActiveJob(topJob)}
                  onOpenDeck={() => setIsDailyMatchVisible(true)}
                  onNavigateAction={route => router.push(route)}
                />

                {curatedOpenings.length > 0 ? (
                  <View style={styles.curatedListCard}>
                    <View style={styles.curatedListHeader}>
                      <Label style={styles.curatedListTitle}>More Curated Openings</Label>
                      <Pressable
                        onPress={() => router.push('/explore')}
                        accessibilityRole="button"
                        accessibilityLabel="View all openings in Explore Jobs"
                        style={state => [
                          styles.viewAllLinkBtn,
                          process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                            ? styles.viewAllLinkHover
                            : null,
                          state.pressed && styles.pressedFade,
                          Platform.OS === 'web' && (state as { focused?: boolean }).focused
                            ? styles.webFocusRing
                            : null,
                        ]}>
                        <Text style={styles.viewAllLinkText}>View all</Text>
                        <ArrowRight size={13} color="#2F4F00" strokeWidth={2.2} />
                      </Pressable>
                    </View>

                    <View style={styles.curatedRows}>
                      {curatedOpenings.map((job, idx) => {
                        const rowScore = matchScores[job.id];
                        return (
                          <Pressable
                            key={`${job.id || 'job'}-${idx}`}
                            onPress={() => setActiveJob(job)}
                            accessibilityRole="button"
                            accessibilityLabel={`Inspect ${job.title} at ${job.company}`}
                            style={state => [
                              styles.curatedRow,
                              idx === curatedOpenings.length - 1 && styles.curatedRowLast,
                              process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                                ? styles.curatedRowHover
                                : null,
                              state.pressed && styles.pressedFade,
                              Platform.OS === 'web' && (state as { focused?: boolean }).focused
                                ? styles.webFocusRing
                                : null,
                            ]}>
                            <CompanyLogo company={job.company} size={36} />
                            <View style={styles.curatedRowInfo}>
                              <Heading style={styles.curatedJobTitle} numberOfLines={1}>
                                {job.title}
                              </Heading>
                              <Body style={styles.curatedJobSub} numberOfLines={1}>
                                {job.company} · {job.location} · {job.workplaceType}
                              </Body>
                            </View>
                            <View style={styles.curatedRowRight}>
                              <View
                                style={[
                                  styles.curatedSalaryBadge,
                                  !/\d/.test(job.salary) && styles.curatedSalaryBadgeNeutral,
                                ]}>
                                <Label
                                  style={[
                                    styles.curatedSalaryText,
                                    !/\d/.test(job.salary) && styles.curatedSalaryTextNeutral,
                                  ]}>
                                  {job.salary}
                                </Label>
                              </View>
                              {typeof rowScore === 'number' ? (
                                <Label style={styles.curatedMatchText}>{rowScore}%</Label>
                              ) : null}
                            </View>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}
              </View>

              <View style={styles.desktopSecondaryCol}>
                <CareerPulseCard
                  hasScheduledInterview={Boolean(nextInterviewItem)}
                  nextInterviewCompany={nextInterviewItem?.job.company}
                  nextInterviewStage={nextInterviewItem?.job.title}
                  nextInterviewTime={
                    nextInterviewItem?.nextInterviewDate ||
                    (nextInterviewItem?.job.interviewStages?.[0]?.title
                      ? `${nextInterviewItem.job.interviewStages[0].title} · Active loop`
                      : 'Interview loop active')
                  }
                  hunterDiscoveredCount={scoutedCount}
                  containerStyle={styles.flushCard}
                />

                <DossierReadinessCard
                  candidateName={profile?.fullName}
                  completedSections={cvHealth?.completedSections}
                  totalSections={cvHealth?.totalSections}
                  summaryText={
                    profile?.headline
                      ? `Master dossier tailored for ${profile.headline}. Open CV Studio to review or export.`
                      : undefined
                  }
                  containerStyle={styles.flushCard}
                />
              </View>
            </View>
          ) : (
            <View style={styles.sectionsStack}>
              {/* Section A: Daily Match Hero Spotlight */}
              <DailyMatchHeroBanner
                topJob={topJob}
                profile={profile}
                count={unreviewedJobs.length}
                topScore={topScore}
                quotaReached={quotaReached}
                containerStyle={isTabletUp ? styles.flushCard : undefined}
                onInspectTopJob={() => topJob && setActiveJob(topJob)}
                onOpenDeck={() => setIsDailyMatchVisible(true)}
                onNavigateAction={route => router.push(route)}
              />

              {/* Section B & C: Responsive 2-Column Row on Tablet / Stacked on Mobile */}
              <View style={isTabletUp ? styles.bentoRow : styles.bentoStack}>
                <CareerPulseCard
                  hasScheduledInterview={Boolean(nextInterviewItem)}
                  nextInterviewCompany={nextInterviewItem?.job.company}
                  nextInterviewStage={nextInterviewItem?.job.title}
                  nextInterviewTime={
                    nextInterviewItem?.nextInterviewDate ||
                    (nextInterviewItem?.job.interviewStages?.[0]?.title
                      ? `${nextInterviewItem.job.interviewStages[0].title} · Active loop`
                      : 'Interview loop active')
                  }
                  hunterDiscoveredCount={scoutedCount}
                  containerStyle={isTabletUp ? styles.bentoCol : undefined}
                />

                <DossierReadinessCard
                  candidateName={profile?.fullName}
                  completedSections={cvHealth?.completedSections}
                  totalSections={cvHealth?.totalSections}
                  summaryText={
                    profile?.headline
                      ? `Master dossier tailored for ${profile.headline}. Open CV Studio to review or export.`
                      : undefined
                  }
                  containerStyle={isTabletUp ? styles.bentoCol : undefined}
                />
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {/* 3. Interactive Daily Match Deck Modal */}
      <DailyMatchModal
        visible={isDailyMatchVisible}
        onClose={() => setIsDailyMatchVisible(false)}
        jobs={unreviewedJobs}
        matchScores={matchScores}
        activeCvs={dailyDeck.activeCvs}
        quota={dailyDeck.quota}
      />

      {/* 4. Single Job Detail Modal */}
      <JobDetailModal
        job={activeJob}
        visible={Boolean(activeJob)}
        onClose={() => setActiveJob(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 4,
  },
  contentWrapper: {
    width: '100%',
    maxWidth: Layout.maxWidthContent,
    alignSelf: 'center',
  },
  contentWrapperWide: {
    maxWidth: Layout.maxWidthWide,
  },
  contentWrapperWorkspace: {
    maxWidth: Layout.maxWidthWorkspace,
  },
  flushCard: {
    paddingHorizontal: 0,
  },
  exploreHeaderBtn: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: Radius.full,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  exploreHeaderBtnHover: {
    backgroundColor: '#F4F6F0',
  },
  exploreHeaderBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#121212',
  },
  desktopWorkspaceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 20,
    paddingTop: 4,
  },
  desktopPrimaryCol: {
    flex: 1.4,
    minWidth: 0,
    gap: 16,
  },
  desktopSecondaryCol: {
    flex: 1,
    minWidth: 0,
    gap: 16,
  },
  curatedListCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.light.border,
    padding: 16,
    gap: 10,
  },
  curatedListHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  curatedListTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: -0.1,
  },
  viewAllLinkBtn: {
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: Radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  viewAllLinkHover: {
    backgroundColor: '#EFFCD3',
  },
  viewAllLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2F4F00',
  },
  curatedRows: {
    gap: 2,
  },
  curatedRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 8,
    paddingVertical: 8,
    marginHorizontal: -8,
    borderRadius: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F2F4EE',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  curatedRowLast: {
    borderBottomWidth: 0,
  },
  curatedRowHover: {
    backgroundColor: '#FAFBF7',
  },
  curatedRowInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  curatedJobTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#121212',
  },
  curatedJobSub: {
    fontSize: 12,
    color: '#5A5D54',
  },
  curatedRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  curatedSalaryBadge: {
    backgroundColor: '#EFFCD3',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.full,
  },
  curatedSalaryBadgeNeutral: {
    backgroundColor: '#F2F4EE',
  },
  curatedSalaryText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2F4F00',
  },
  curatedSalaryTextNeutral: {
    color: '#5A5D54',
  },
  curatedMatchText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#121212',
    fontVariant: ['tabular-nums'],
    minWidth: 32,
    textAlign: 'right',
  },
  sectionsStack: {
    gap: 16,
  },
  bentoStack: {
    gap: 14,
  },
  bentoRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 16,
    paddingHorizontal: 0,
  },
  bentoCol: {
    flex: 1,
    paddingHorizontal: 0,
  },
  stateBox: {
    paddingHorizontal: 24,
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  stateTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#121212',
    textAlign: 'center',
  },
  stateBody: {
    fontSize: 13,
    lineHeight: 19,
    color: '#5A5D54',
    textAlign: 'center',
    maxWidth: 300,
  },
  retryBtn: {
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: Radius.full,
    backgroundColor: '#121212',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  retryBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: '#FFFFFF',
  },
  pressedFade: {
    opacity: 0.78,
  },
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 2,
  } as any,
});
