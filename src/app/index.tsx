import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AlertCircle } from 'lucide-react-native';
import { Colors, Layout, Radius } from '@/constants/theme';
import { useDockClearance } from '@/components/organisms/floating-dock';
import { Body, Heading, Label } from '@/components/atoms/typography';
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
  MiniAppGateway,
  useJobs,
  useVacanciesStore,
} from '@/modules/vacancies';
import { useAuth } from '@/modules/auth';

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const isWideGrid = width >= 860;
  const dockClearance = useDockClearance();

  const { isAuthenticated, user } = useAuth();
  const passedJobIds = useVacanciesStore(s => s.passedJobIds);

  const { jobs, activeJob, isLoading, error, setActiveJob, refresh } = useJobs('all', {
    ignoreFilters: true,
    enabled: isAuthenticated,
  });
  const { profile, refresh: refreshProfile } = useCandidateProfile();
  const cvHealth = useCvHealth(profile);
  const {
    allItems,
    countsByStage,
    getAll: refreshPipeline,
  } = usePipeline();

  const [isDailyMatchVisible, setIsDailyMatchVisible] = useState(false);

  const unreviewedJobs = useMemo(() => {
    const trackedIds = new Set(allItems.map(item => item.job.id));
    const passedIds = new Set(passedJobIds);
    return jobs.filter(job => !trackedIds.has(job.id) && !passedIds.has(job.id));
  }, [allItems, jobs, passedJobIds]);

  const candidateName = user?.name || profile?.fullName || 'Candidate';
  const topJob = unreviewedJobs[0];
  const topScore = computeJobMatchScore(topJob, profile);
  const matchScores = useMemo(
    () => buildJobMatchScoreMap(unreviewedJobs, profile),
    [unreviewedJobs, profile],
  );
  const scoutedCount = countsByStage.scouted ?? 0;
  const nextInterviewItem = allItems.find(item => item.stage === 'interviewing');

  const handleRefresh = () => {
    Promise.all([
      refresh(),
      refreshProfile(),
      refreshPipeline(undefined, { silent: true }),
    ]).catch(() => {});
  };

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
        <View style={[styles.contentWrapper, isWideGrid && styles.contentWrapperWide]}>
          {/* 1. Header: Candidate Greeting + Search Shortcut */}
          <ExploreHeader
            candidateName={candidateName}
            onOpenSearch={() => router.push('/explore')}
          />

          {/* 2. Loading, Error, Empty, or Dashboard Content */}
          {isLoading && jobs.length === 0 ? (
            <View style={styles.stateBox} accessibilityLiveRegion="polite">
              <ActivityIndicator size="small" color="#121212" />
              <Body style={styles.stateBody}>Loading curated opportunities...</Body>
            </View>
          ) : error && jobs.length === 0 ? (
            <View style={styles.stateBox} accessibilityLiveRegion="polite">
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
          ) : (
            <View style={styles.sectionsStack}>
              {/* Section A: Daily Match Hero Spotlight (Adaptive for Onboarding / Empty Feed) */}
              <DailyMatchHeroBanner
                topJob={topJob}
                profile={profile}
                count={unreviewedJobs.length}
                topScore={topScore}
                onInspectTopJob={() => topJob && setActiveJob(topJob)}
                onOpenDeck={() => setIsDailyMatchVisible(true)}
                onNavigateAction={route => router.push(route)}
              />

              {/* Section B: Compact Quick-Action Rail */}
              <MiniAppGateway
                onOpenDailyMatch={() => setIsDailyMatchVisible(true)}
                unreviewedMatchCount={unreviewedJobs.length}
                hunterDiscoveredCount={scoutedCount}
              />

              {/* Section C & D: Responsive 2-Column Bento Row on Tablet/Desktop */}
              <View style={isWideGrid ? styles.bentoRow : styles.bentoStack}>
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
                  containerStyle={isWideGrid ? styles.bentoCol : undefined}
                />

                <DossierReadinessCard
                  candidateName={profile?.fullName}
                  atsScore={cvHealth?.score}
                  summaryText={
                    profile?.headline
                      ? `Master dossier tailored for ${profile.headline}. Open CV Studio to review or export.`
                      : undefined
                  }
                  containerStyle={isWideGrid ? styles.bentoCol : undefined}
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
    paddingHorizontal: 12,
  },
  sectionsStack: {
    gap: 14,
  },
  bentoStack: {
    gap: 14,
  },
  bentoRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 14,
    paddingHorizontal: 20,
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
