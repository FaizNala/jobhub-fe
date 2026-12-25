import React, { useEffect, useMemo, useState } from 'react';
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
import { AlertCircle, ArrowLeft, Search, X } from 'lucide-react-native';
import { Colors, ControlPresets, Layout, Radius } from '@/constants/theme';
import { useDockClearance } from '@/components/organisms/floating-dock';
import { WorkspaceHeader } from '@/components/organisms/workspace-header';
import { useResponsive } from '@/hooks/use-responsive';
import { Body, Heading, Label, TextInput } from '@/components/atoms/typography';
import { useAuth } from '@/modules/auth';
import { useCvDocuments } from '@/modules/cv-studio';
import { usePipeline } from '@/modules/pipeline';
import {
  BentoJobCard,
  FilterPillBar,
  JobDetailContent,
  JobDetailModal,
  useJobs,
  type Job,
} from '@/modules/vacancies';

const TRACKED_STAGE_LABELS: Record<string, string> = {
  scouted: 'Scouted',
  shortlisted: 'Shortlist',
  applied: 'Applied',
  interviewing: 'Interview',
  offered: 'Offer',
  rejected: 'Closed',
};

export default function ExploreJobsScreen() {
  const { isDesktop, isTablet, showSidebar, gutter, contentWidth } = useResponsive();
  const masterWidth = contentWidth >= 1160 ? 416 : 356;
  const dockClearance = useDockClearance(undefined, 28);
  const { isAuthenticated } = useAuth();
  const { allItems: pipelineItems } = usePipeline();
  const trackedStageByJobId = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of pipelineItems) {
      map.set(item.job.id, TRACKED_STAGE_LABELS[item.stage] ?? 'In Tracker');
    }
    return map;
  }, [pipelineItems]);
  const { documents, entitlements } = useCvDocuments(isAuthenticated);
  const baseCvs = documents.filter(
    d => d.kind === 'base' && !d.isReadOnly && (entitlements.multiCvMatching || d.isPrimary),
  );
  const [selectedCvFilter, setSelectedCvFilter] = useState<string | undefined>(undefined);
  const [activeJob, setActiveJob] = useState<Job | null>(null);

  const {
    jobs,
    selectedCategory,
    searchQuery,
    isLoading,
    error,
    setSelectedCategory,
    setSearchQuery,
    refresh,
  } = useJobs('all', { cvDocumentId: selectedCvFilter });

  const [draftQuery, setDraftQuery] = useState(searchQuery);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (draftQuery !== searchQuery) {
        setSearchQuery(draftQuery);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [draftQuery, searchQuery, setSearchQuery]);

  const selectedJob = jobs.find(j => j.id === selectedJobId) ?? jobs[0] ?? null;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const handleClearFilters = () => {
    setDraftQuery('');
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedCvFilter(undefined);
  };

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    draftQuery.trim().length > 0 ||
    Boolean(selectedCvFilter);

  const cvFilterStripNode =
    baseCvs.length > 1 ? (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.cvFilterRow}>
        <Pressable
          onPress={() => setSelectedCvFilter(undefined)}
          accessibilityRole="button"
          accessibilityState={{ selected: !selectedCvFilter }}
          style={state => [
            styles.cvFilterPill,
            !selectedCvFilter && styles.cvFilterPillActive,
            process.env.EXPO_OS === 'web' &&
            selectedCvFilter &&
            (state as { hovered?: boolean }).hovered
              ? styles.webSurfaceHover
              : null,
            state.pressed && styles.pressedFade,
            Platform.OS === 'web' && (state as { focused?: boolean }).focused
              ? styles.webFocusRing
              : null,
          ]}>
          <Label
            style={[
              styles.cvFilterText,
              !selectedCvFilter && styles.cvFilterTextActive,
            ]}>
            All CVs
          </Label>
        </Pressable>
        {baseCvs.map(cv => {
          const active = selectedCvFilter === cv.id;
          return (
            <Pressable
              key={cv.id}
              onPress={() => setSelectedCvFilter(active ? undefined : cv.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={state => [
                styles.cvFilterPill,
                active && styles.cvFilterPillActive,
                process.env.EXPO_OS === 'web' &&
                !active &&
                (state as { hovered?: boolean }).hovered
                  ? styles.webSurfaceHover
                  : null,
                state.pressed && styles.pressedFade,
                Platform.OS === 'web' && (state as { focused?: boolean }).focused
                  ? styles.webFocusRing
                  : null,
              ]}>
              <Label
                numberOfLines={1}
                style={[styles.cvFilterText, active && styles.cvFilterTextActive]}>
                {cv.title || cv.targetRole || 'Role CV'}
              </Label>
            </Pressable>
          );
        })}
      </ScrollView>
    ) : null;

  const pageShellStyle = [
    styles.pageShell,
    isTablet && styles.pageShellTablet,
    isDesktop && styles.pageShellDesktop,
    { paddingHorizontal: gutter },
  ];

  const searchInputNode = (
    <View
      style={[
        styles.searchBox,
        isTablet && styles.searchBoxTablet,
        isDesktop && styles.searchBoxDesktop,
      ]}>
      <Search size={16} color="#5A5D54" />
      <TextInput
        value={draftQuery}
        onChangeText={setDraftQuery}
        placeholder="Search role, company, or skill..."
        placeholderTextColor="#5A5D54"
        returnKeyType="search"
        style={styles.searchInput}
        accessibilityLabel="Search jobs by keyword"
      />
      {draftQuery.length > 0 ? (
        <Pressable
          onPress={() => {
            setDraftQuery('');
            setSearchQuery('');
          }}
          accessibilityRole="button"
          accessibilityLabel="Clear search query"
          style={state => [
            styles.clearSearchBtn,
            state.pressed && styles.pressedFade,
            Platform.OS === 'web' && (state as { focused?: boolean }).focused
              ? styles.webFocusRing
              : null,
          ]}>
          <X size={15} color="#5A5D54" />
        </Pressable>
      ) : null}
    </View>
  );

  const backButton = !showSidebar ? (
    <Pressable
      onPress={handleBack}
      accessibilityRole="button"
      accessibilityLabel="Back to Home"
      style={state => [
        styles.backButton,
        isTablet && styles.backButtonTablet,
        process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
          ? styles.webSurfaceHover
          : null,
        state.pressed && styles.pressedFade,
        Platform.OS === 'web' && (state as { focused?: boolean }).focused
          ? styles.webFocusRing
          : null,
      ]}>
      <ArrowLeft size={18} color="#121212" strokeWidth={2.2} />
    </Pressable>
  ) : undefined;

  const emptyOrErrorState =
    isLoading && jobs.length === 0 ? (
      <View style={styles.stateBox} accessibilityLiveRegion="polite">
        <ActivityIndicator size="small" color="#121212" />
        <Body style={styles.stateBody}>Searching active openings...</Body>
      </View>
    ) : error && jobs.length === 0 ? (
      <View style={styles.stateBox} accessibilityLiveRegion="polite">
        <AlertCircle size={22} color="#991B1B" />
        <Heading style={styles.stateTitle}>Unable to load roles</Heading>
        <Body style={styles.stateBody}>{error}</Body>
        <Pressable
          onPress={() => {
            refresh().catch(() => {});
          }}
          accessibilityRole="button"
          accessibilityLabel="Retry job search"
          style={state => [
            styles.actionBtn,
            state.pressed && styles.pressedFade,
            Platform.OS === 'web' && (state as { focused?: boolean }).focused
              ? styles.webFocusRing
              : null,
          ]}>
          <Label style={styles.actionBtnText}>RETRY</Label>
        </Pressable>
      </View>
    ) : jobs.length === 0 ? (
      <View style={styles.stateBox} accessibilityLiveRegion="polite">
        <Heading style={styles.stateTitle}>No matching openings</Heading>
        <Body style={styles.stateBody}>
          Try another keyword or clear the active category filter.
        </Body>
        {hasActiveFilters ? (
          <Pressable
            onPress={handleClearFilters}
            accessibilityRole="button"
            accessibilityLabel="Clear search and category filters"
            style={state => [
              styles.actionBtn,
              state.pressed && styles.pressedFade,
              Platform.OS === 'web' && (state as { focused?: boolean }).focused
                ? styles.webFocusRing
                : null,
            ]}>
            <Label style={styles.actionBtnText}>CLEAR FILTERS</Label>
          </Pressable>
        ) : null}
      </View>
    ) : null;

  if (isDesktop) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        <View style={[pageShellStyle, styles.desktopRoot]}>
          <WorkspaceHeader
            eyebrow="OPPORTUNITY FEED"
            title="Explore Jobs"
            subtitle={
              jobs.length === 1
                ? '1 verified opening'
                : `${jobs.length} verified openings`
            }
            rightAccessory={searchInputNode}
            style={styles.desktopWorkspaceHeader}
          />

          <View style={styles.filterToolbarDesktop}>
            <FilterPillBar
              compact
              wrap
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              contentContainerStyle={styles.flushFilterBar}
            />
            {cvFilterStripNode}
          </View>

          {emptyOrErrorState ? (
            <View style={styles.desktopStateWrap}>{emptyOrErrorState}</View>
          ) : (
            <View style={styles.splitWorkspace}>
              <View style={[styles.masterPaneWrap, { width: masterWidth }]}>
                <ScrollView
                  style={styles.masterScroll}
                  showsVerticalScrollIndicator={true}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.masterListContent}
                  refreshControl={
                    Platform.OS !== 'web' ? (
                      <RefreshControl
                        refreshing={isLoading}
                        onRefresh={() => {
                          refresh().catch(() => {});
                        }}
                        tintColor="#121212"
                        colors={['#121212']}
                      />
                    ) : undefined
                  }>
                  {jobs.map(job => (
                    <BentoJobCard
                      key={job.id}
                      job={job}
                      variant="row"
                      selected={selectedJob?.id === job.id}
                      trackedStage={trackedStageByJobId.get(job.id)}
                      onPress={pressedJob => setSelectedJobId(pressedJob.id)}
                    />
                  ))}
                </ScrollView>
              </View>

              <View style={styles.detailPane}>
                {selectedJob ? (
                  <JobDetailContent job={selectedJob} mode="embedded" />
                ) : null}
              </View>
            </View>
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <View style={[pageShellStyle, styles.compactTopChrome]}>
        <WorkspaceHeader
          eyebrow="OPPORTUNITY FEED"
          title="Explore Jobs"
          subtitle={jobs.length === 1 ? '1 verified opening' : `${jobs.length} verified openings`}
          leftAccessory={backButton}
        />

        <View style={styles.searchRow}>{searchInputNode}</View>

        <View style={styles.filterStripCompact}>
          <FilterPillBar
            compact={isTablet}
            wrap={isTablet}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            contentContainerStyle={styles.flushFilterBar}
          />
          {cvFilterStripNode}
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.scrollContent, { paddingBottom: dockClearance }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          Platform.OS !== 'web' ? (
            <RefreshControl
              refreshing={isLoading}
              onRefresh={() => {
                refresh().catch(() => {});
              }}
              tintColor="#121212"
              colors={['#121212']}
            />
          ) : undefined
        }>
        <View style={pageShellStyle}>
          {emptyOrErrorState ? (
            emptyOrErrorState
          ) : (
            <View
              style={
                isTablet
                  ? process.env.EXPO_OS === 'web'
                    ? styles.gridTabletWeb
                    : styles.gridRow
                  : styles.cardsStack
              }>
              {jobs.map(job => (
                <View
                  key={job.id}
                  style={
                    isTablet
                      ? process.env.EXPO_OS === 'web'
                        ? styles.gridItemWeb
                        : styles.gridItem
                      : undefined
                  }>
                  <BentoJobCard
                    job={job}
                    variant="card"
                    trackedStage={trackedStageByJobId.get(job.id)}
                    onPress={setActiveJob}
                  />
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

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
  pageShell: {
    width: '100%',
    maxWidth: Layout.maxWidthContent,
    alignSelf: 'center',
  },
  pageShellTablet: {
    maxWidth: Layout.maxWidthWide,
  },
  pageShellDesktop: {
    maxWidth: Layout.maxWidthWorkspace,
  },
  desktopRoot: {
    flex: 1,
    minHeight: 0,
  },
  desktopWorkspaceHeader: {
    paddingTop: 14,
    paddingBottom: 10,
  },
  compactTopChrome: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.border,
  },
  backButton: {
    ...ControlPresets.iconCircle,
    width: 44,
    height: 44,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  backButtonTablet: {
    borderRadius: Radius.full,
  },
  searchRow: {
    paddingBottom: 10,
  },
  searchBox: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.full,
    paddingLeft: 14,
    paddingRight: 8,
  },
  searchBoxTablet: {
    borderRadius: Radius.full,
  },
  searchBoxDesktop: {
    width: 340,
    minHeight: 40,
    borderRadius: Radius.full,
  },
  searchInput: {
    flex: 1,
    minHeight: 38,
    fontSize: 13.5,
    color: '#121212',
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null),
  },
  clearSearchBtn: {
    width: 34,
    height: 34,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  filterToolbarDesktop: {
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.border,
  },
  filterStripCompact: {
    paddingBottom: 10,
  },
  flushFilterBar: {
    paddingHorizontal: 0,
    paddingVertical: 2,
  },
  cvFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 8,
  },
  cvFilterPill: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  cvFilterPillActive: {
    ...ControlPresets.selectableActiveLime,
  },
  cvFilterText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5A5D54',
  },
  cvFilterTextActive: {
    color: '#121212',
    fontWeight: '700',
  },
  desktopStateWrap: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 32,
  },
  splitWorkspace: {
    flex: 1,
    minHeight: 0,
    flexDirection: 'row',
    gap: 20,
    paddingTop: 12,
    paddingBottom: 14,
  },
  masterPaneWrap: {
    flexGrow: 0,
    flexShrink: 0,
    minHeight: 0,
  },
  masterScroll: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    ...(process.env.EXPO_OS === 'web'
      ? ({
          scrollbarWidth: 'thin',
          scrollbarColor: '#C8CEC0 transparent',
        } as any)
      : null),
  },
  masterListContent: {
    gap: 10,
    paddingTop: 4,
    paddingLeft: 4,
    paddingRight: 10,
    paddingBottom: 16,
  },
  detailPane: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.light.border,
    overflow: 'hidden',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 14,
  },
  cardsStack: {
    gap: 12,
  },
  gridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  gridTabletWeb: {
    ...(process.env.EXPO_OS === 'web'
      ? ({
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 14,
          alignItems: 'stretch',
        } as any)
      : null),
  },
  gridItem: {
    width: '48.8%',
  },
  gridItemWeb: {
    minWidth: 0,
    height: '100%',
  },
  stateBox: {
    padding: 28,
    borderRadius: Radius.lg,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.border,
    alignItems: 'center',
    gap: 10,
  },
  stateTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#121212',
  },
  stateBody: {
    fontSize: 13,
    color: '#5A5D54',
    textAlign: 'center',
  },
  actionBtn: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: Radius.full,
    backgroundColor: '#121212',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  actionBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  webSurfaceHover: {
    backgroundColor: '#F4F6F0',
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
