import React, { useEffect, useState } from 'react';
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
import { AlertCircle, ArrowLeft, Search, X } from 'lucide-react-native';
import { Colors, ControlPresets, Layout, Radius } from '@/constants/theme';
import { useDockClearance } from '@/components/organisms/floating-dock';
import { Body, Heading, Label, TextInput } from '@/components/atoms/typography';
import {
  BentoJobCard,
  FilterPillBar,
  JobDetailModal,
  useJobs,
} from '@/modules/vacancies';

export default function ExploreJobsScreen() {
  const { width } = useWindowDimensions();
  const isWideGrid = width >= 860;
  const dockClearance = useDockClearance();

  const {
    jobs,
    activeJob,
    selectedCategory,
    searchQuery,
    isLoading,
    error,
    setSelectedCategory,
    setSearchQuery,
    setActiveJob,
    refresh,
  } = useJobs('all');

  const [draftQuery, setDraftQuery] = useState(searchQuery);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (draftQuery !== searchQuery) {
        setSearchQuery(draftQuery);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [draftQuery, searchQuery, setSearchQuery]);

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
  };

  const hasActiveFilters = selectedCategory !== 'all' || draftQuery.trim().length > 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <View style={[styles.contentWrapper, isWideGrid && styles.contentWrapperWide]}>
        {/* Compact Header */}
        <View style={styles.headerRow}>
          <Pressable
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Back to Home"
            style={state => [
              styles.backButton,
              state.pressed && styles.pressedFade,
              Platform.OS === 'web' && (state as { focused?: boolean }).focused
                ? styles.webFocusRing
                : null,
            ]}>
            <ArrowLeft size={19} color="#121212" strokeWidth={2.2} />
          </Pressable>
          <Heading style={styles.headerTitle}>Explore Roles</Heading>
          <Label style={styles.resultCount}>
            {jobs.length === 1 ? '1 Role' : `${jobs.length} Roles`}
          </Label>
        </View>

        {/* Search Input */}
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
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
        </View>

        {/* Category Filter Strip */}
        <View style={styles.filterStrip}>
          <FilterPillBar
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
          />
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: dockClearance }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={() => {
              refresh().catch(() => {});
            }}
            tintColor="#121212"
            colors={['#121212']}
          />
        }>
        <View style={[styles.contentWrapper, isWideGrid && styles.contentWrapperWide]}>
          {isLoading && jobs.length === 0 ? (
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
          ) : (
            <View style={isWideGrid ? styles.gridRow : styles.cardsStack}>
              {jobs.map(job => (
                <View key={job.id} style={isWideGrid ? styles.gridItem : undefined}>
                  <BentoJobCard job={job} onPress={setActiveJob} />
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
  contentWrapper: {
    width: '100%',
    maxWidth: Layout.maxWidthContent,
    alignSelf: 'center',
  },
  contentWrapperWide: {
    maxWidth: Layout.maxWidthWide,
    paddingHorizontal: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 10,
  },
  backButton: {
    ...ControlPresets.iconCircle,
    width: 44,
    height: 44,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E6DC',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  headerTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: -0.4,
  },
  resultCount: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5A5D54',
  },
  searchRow: {
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  searchBox: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E6DC',
    borderRadius: Radius.full,
    paddingLeft: 14,
    paddingRight: 8,
  },
  searchInput: {
    flex: 1,
    minHeight: 42,
    fontSize: 14,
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
  filterStrip: {
    paddingBottom: 8,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 6,
  },
  cardsStack: {
    paddingHorizontal: 20,
    gap: 12,
  },
  gridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    gap: 14,
  },
  gridItem: {
    width: '48.8%',
  },
  stateBox: {
    marginHorizontal: 20,
    marginTop: 12,
    padding: 24,
    borderRadius: Radius.lg,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E6DC',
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
