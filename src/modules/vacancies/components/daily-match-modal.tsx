import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { CheckCircle2, X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useQueryClient } from '@tanstack/react-query';
import { Colors, Radius } from '@/constants/theme';
import { Label, Text } from '@/components/atoms/typography';
import { useResponsive } from '@/hooks/use-responsive';
import { DailyDeckCvSummary, DailyDeckQuota, Job } from '../vacancies.types';
import { useDailyMatchDeck } from '../vacancies.hooks';
import { vacanciesService } from '../vacancies.service';
import { useVacanciesStore } from '../vacancies.store';
import { usePipeline } from '@/modules/pipeline';
import { MatchDeckCard } from './match-deck-card';
import { MatchDeckControls } from './match-deck-controls';
import { MatchDeckEmpty } from './match-deck-empty';
import { JobDetailModal } from './job-detail-modal';
import {
  SwipeableDeckCard,
  type SwipeDirection,
  type SwipeableDeckCardHandle,
} from './swipeable-deck-card';

interface DailyMatchModalProps {
  visible: boolean;
  onClose: () => void;
  jobs: Job[];
  matchScores?: Record<string, number>;
  activeCvs?: DailyDeckCvSummary[];
  quota?: DailyDeckQuota;
}

const SWIPE_THRESHOLD = 96;

export function DailyMatchModal({
  visible,
  onClose,
  jobs,
  matchScores = {},
  activeCvs = [],
  quota,
}: DailyMatchModalProps) {
  const reducedMotion = useReducedMotion();
  const { isDesktop } = useResponsive();
  const qc = useQueryClient();
  const isDesktopFrame = isDesktop && process.env.EXPO_OS === 'web';

  const [selectedCvId, setSelectedCvId] = useState<string | undefined>(undefined);
  const [deckJobs, setDeckJobs] = useState<Job[]>(jobs);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [history, setHistory] = useState<{ id: string; action: 'pass' | 'track' }[]>([]);
  const [liveQuota, setLiveQuota] = useState<DailyDeckQuota | undefined>(quota);
  const wasVisibleRef = useRef(false);
  const [syncedDeckKey, setSyncedDeckKey] = useState('');
  const passedJobIds = useVacanciesStore(s => s.passedJobIds);
  const markJobPassed = useVacanciesStore(s => s.markJobPassed);
  const unmarkJobPassed = useVacanciesStore(s => s.unmarkJobPassed);
  const clearPassedJobs = useVacanciesStore(s => s.clearPassedJobs);
  const {
    allItems: pipelineItems,
    create: createPipelineItem,
    remove: removePipelineItem,
    getAll: fetchPipelineItems,
  } = usePipeline();
  const filteredDeck = useDailyMatchDeck(selectedCvId, visible && Boolean(selectedCvId));
  const trackedCount = pipelineItems.length;
  const [activeJobDetail, setActiveJobDetail] = useState<Job | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);
  const [isAnimatingExit, setIsAnimatingExit] = useState(false);

  const frontCardRef = useRef<SwipeableDeckCardHandle>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const frontDragX = useSharedValue(0);

  // Snapshot incoming jobs when opening so tracking/passing doesn't shift indices mid-session.
  useEffect(() => {
    if (visible && !wasVisibleRef.current) {
      setSelectedCvId(undefined);
      setSyncedDeckKey('all');
      setDeckJobs(jobs);
      setCurrentIndex(0);
      setHistory([]);
      setLiveQuota(quota);
      setIsAnimatingExit(false);
    }
    wasVisibleRef.current = visible;
  }, [jobs, quota, visible]);

  const selectAllCvsDeck = useCallback(() => {
    setSelectedCvId(undefined);
    setSyncedDeckKey('all');
    setDeckJobs(jobs);
    setCurrentIndex(0);
    setHistory([]);
    setIsAnimatingExit(false);
  }, [jobs]);

  // Snapshot each CV-filtered deck once per selection so background Save/Pass invalidations do not wipe Undo or progress.
  useEffect(() => {
    if (!visible || !selectedCvId) return;
    const targetKey = `cv:${selectedCvId}`;
    if (syncedDeckKey === targetKey) return;
    if (filteredDeck.isLoading || filteredDeck.isFetching || filteredDeck.dataUpdatedAt <= 0) {
      return;
    }
    const trackedIds = new Set(pipelineItems.map(item => item.job.id));
    const passedIds = new Set(passedJobIds);
    const nextJobs = filteredDeck.items.filter(
      j => !trackedIds.has(j.id) && !passedIds.has(j.id),
    );
    const frame = requestAnimationFrame(() => {
      setSyncedDeckKey(targetKey);
      setDeckJobs(nextJobs);
      setCurrentIndex(0);
      setHistory([]);
      setIsAnimatingExit(false);
    });
    return () => cancelAnimationFrame(frame);
  }, [
    filteredDeck.dataUpdatedAt,
    filteredDeck.isFetching,
    filteredDeck.isLoading,
    filteredDeck.items,
    passedJobIds,
    pipelineItems,
    selectedCvId,
    syncedDeckKey,
    visible,
  ]);

  const isFilteringDeck =
    Boolean(selectedCvId) && syncedDeckKey !== `cv:${selectedCvId}`;

  const currentJob = deckJobs[currentIndex];
  const nextJob = deckJobs[currentIndex + 1];
  const totalCount = deckJobs.length;

  const savedJobsInSession = useMemo(() => {
    const savedIds = new Set(
      history.filter(entry => entry.action === 'track').map(entry => entry.id),
    );
    return deckJobs.filter(job => savedIds.has(job.id));
  }, [deckJobs, history]);

  const passedSessionCount = useMemo(
    () => history.filter(entry => entry.action === 'pass').length,
    [history],
  );

  useEffect(() => {
    frontDragX.set(0);
  }, [currentIndex, frontDragX]);

  useEffect(() => {
    if (!visible) return;
    fetchPipelineItems(undefined, { silent: true }).catch(() => {});
  }, [fetchPipelineItems, visible]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastText(msg);
    toastTimerRef.current = setTimeout(() => {
      setToastText(null);
    }, 2200);
  }, []);

  const commitSwipeAction = useCallback(
    (direction: SwipeDirection) => {
      if (!currentJob) {
        setIsAnimatingExit(false);
        return;
      }

      if (direction === 'right') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        createPipelineItem({
          job: currentJob,
          stage: 'shortlisted',
          notes: [],
        }).catch(() => {});
        vacanciesService
          .recordDeckAction(currentJob.id, 'save')
          .then(res => {
            if (res.data.quota) setLiveQuota(res.data.quota);
            qc.invalidateQueries({ queryKey: ['vacancies', 'daily-deck'] });
          })
          .catch(() => {});

        setHistory(prev => [...prev, { id: currentJob.id, action: 'track' }]);
        showToast(`Saved ${currentJob.company} to Tracker`);
      } else {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        markJobPassed(currentJob.id);
        vacanciesService
          .recordDeckAction(currentJob.id, 'pass')
          .then(res => {
            if (res.data.quota) setLiveQuota(res.data.quota);
            qc.invalidateQueries({ queryKey: ['vacancies', 'daily-deck'] });
          })
          .catch(() => {});
        setHistory(prev => [...prev, { id: currentJob.id, action: 'pass' }]);
      }

      setCurrentIndex(prev => prev + 1);
      setIsAnimatingExit(false);
    },
    [createPipelineItem, currentJob, markJobPassed, qc, showToast],
  );

  const handlePass = useCallback(() => {
    if (!currentJob || isAnimatingExit) return;
    frontCardRef.current?.triggerSwipe('left');
  }, [currentJob, isAnimatingExit]);

  const handleTrack = useCallback(() => {
    if (!currentJob || isAnimatingExit) return;
    frontCardRef.current?.triggerSwipe('right');
  }, [currentJob, isAnimatingExit]);

  const handleUndo = useCallback(() => {
    if (history.length === 0 || isAnimatingExit) return;
    const lastEntry = history[history.length - 1];
    if (lastEntry?.action === 'track') {
      const existing = pipelineItems.find(item => item.job.id === lastEntry.id);
      if (
        existing &&
        (existing.stage === 'applied' ||
          existing.stage === 'interviewing' ||
          existing.stage === 'offered' ||
          existing.stage === 'rejected')
      ) {
        showToast('Cannot undo an application already submitted');
        return;
      }
      if (existing) {
        removePipelineItem(existing.id).catch(() => {});
      }
    } else if (lastEntry?.action === 'pass') {
      unmarkJobPassed(lastEntry.id);
    }
    if (lastEntry?.id) {
      vacanciesService
        .undoDeckAction(lastEntry.id)
        .then(res => {
          if (res.data.quota) setLiveQuota(res.data.quota);
          qc.invalidateQueries({ queryKey: ['vacancies', 'daily-deck'] });
        })
        .catch(() => {});
    }
    setHistory(prev => prev.slice(0, -1));
    setCurrentIndex(prev => Math.max(0, prev - 1));
  }, [history, isAnimatingExit, pipelineItems, qc, removePipelineItem, showToast, unmarkJobPassed]);

  const handleResetDeck = useCallback(() => {
    clearPassedJobs();
    if (selectedCvId) {
      setSyncedDeckKey('');
      void filteredDeck.refresh();
    } else {
      setDeckJobs(jobs);
    }
    setCurrentIndex(0);
    setHistory([]);
    setIsAnimatingExit(false);
  }, [clearPassedJobs, filteredDeck, jobs, selectedCvId]);

  const handleClose = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible || activeJobDetail) return;

    const onKeyDown = (event: KeyboardEvent) => {
      const targetTag = (event.target as { tagName?: string } | null)?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA') return;

      if (event.key === 'Escape') {
        event.preventDefault();
        handleClose();
        return;
      }
      if ((event.key === 'z' || event.key === 'Backspace') && history.length > 0 && !isAnimatingExit) {
        event.preventDefault();
        handleUndo();
        return;
      }
      if (!currentJob || isAnimatingExit) return;

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handlePass();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        handleTrack();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        setActiveJobDetail(currentJob);
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    activeJobDetail,
    currentJob,
    handleClose,
    handlePass,
    handleTrack,
    handleUndo,
    history.length,
    isAnimatingExit,
    visible,
  ]);

  const nextCardAnimatedStyle = useAnimatedStyle(() => {
    if (reducedMotion) {
      return {
        opacity: 0.94,
        transform: [{ scale: 0.96 }, { translateY: 10 }],
      };
    }

    const dragAbs = Math.min(Math.abs(frontDragX.get()), SWIPE_THRESHOLD);
    const scale = interpolate(dragAbs, [0, SWIPE_THRESHOLD], [0.95, 1], Extrapolation.CLAMP);
    const translateY = interpolate(dragAbs, [0, SWIPE_THRESHOLD], [12, 0], Extrapolation.CLAMP);
    const opacity = interpolate(dragAbs, [0, SWIPE_THRESHOLD], [0.92, 1], Extrapolation.CLAMP);

    return {
      opacity,
      transform: [{ scale }, { translateY }],
    };
  });

  const effectiveMatchScores = useMemo(() => {
    const merged: Record<string, number> = { ...matchScores };
    for (const j of deckJobs) {
      if (typeof j.matchMeta?.score === 'number' && j.matchMeta.score > 0) {
        merged[j.id] = j.matchMeta.score;
      }
    }
    return merged;
  }, [deckJobs, matchScores]);

  const currentScore = currentJob ? effectiveMatchScores[currentJob.id] : undefined;
  const nextScore = nextJob ? effectiveMatchScores[nextJob.id] : undefined;

  return (
    <Modal
      visible={visible}
      transparent={isDesktopFrame}
      statusBarTranslucent
      animationType={reducedMotion ? 'fade' : isDesktopFrame ? 'fade' : 'slide'}
      presentationStyle={isDesktopFrame ? undefined : 'fullScreen'}
      onRequestClose={handleClose}>
      <GestureHandlerRootView style={styles.gestureRoot}>
        <View style={[styles.mobileFullRoot, isDesktopFrame && styles.desktopBackdrop]}>
          <View style={[styles.mobileFullRoot, isDesktopFrame && styles.desktopFrame]}>
            <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
              <StatusBar style="dark" />

          {/* Floating Minimal Top Bar */}
          <View style={styles.topBarWrapper}>
            <View style={styles.topBar}>
              <View style={styles.progressTrackWrap}>
                <View style={styles.segmentsRow} accessibilityElementsHidden>
                  {deckJobs.map((job, idx) => {
                    const isReviewed = idx < currentIndex;
                    const isCurrent = idx === currentIndex;
                    return (
                      <View
                        key={job.id}
                        style={[
                          styles.progressSegment,
                          isReviewed && styles.progressSegmentDone,
                          isCurrent && styles.progressSegmentActive,
                        ]}
                      />
                    );
                  })}
                </View>
                <Text style={styles.progressLabel}>
                  {(() => {
                    const deckProgress = currentJob
                      ? `${currentIndex + 1} / ${totalCount}`
                      : `${totalCount} / ${totalCount}`;
                    const showQuota =
                      Boolean(liveQuota) &&
                      (liveQuota!.remainingToday < liveQuota!.limit ||
                        liveQuota!.remainingToday <= 10);
                    return showQuota
                      ? `${deckProgress} · ${liveQuota!.remainingToday} left today`
                      : deckProgress;
                  })()}
                </Text>
              </View>

              <Pressable
                onPress={handleClose}
                style={state => [
                  styles.closeBtn,
                  process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                    ? styles.closeBtnHover
                    : null,
                  state.pressed && styles.pressedFade,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Close Match Deck">
                <X size={18} color="#121212" strokeWidth={2.4} />
              </Pressable>
            </View>
            {activeCvs.length > 1 ? (
              <View style={styles.cvFilterWrap}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.cvFilterRow}>
                  <Pressable
                    onPress={selectAllCvsDeck}
                    accessibilityRole="button"
                    accessibilityState={{ selected: !selectedCvId }}
                    style={state => [
                      styles.cvPill,
                      !selectedCvId && styles.cvPillActive,
                      state.pressed && styles.pressedFade,
                    ]}>
                    <Label style={[styles.cvPillText, !selectedCvId && styles.cvPillTextActive]}>
                      All CVs
                    </Label>
                  </Pressable>
                  {activeCvs.map(cv => {
                    const active = selectedCvId === cv.id;
                    return (
                      <Pressable
                        key={cv.id}
                        onPress={() => {
                          if (active) {
                            selectAllCvsDeck();
                          } else {
                            setSyncedDeckKey('');
                            setSelectedCvId(cv.id);
                          }
                        }}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        style={state => [
                          styles.cvPill,
                          active && styles.cvPillActive,
                          state.pressed && styles.pressedFade,
                        ]}>
                        <Label
                          numberOfLines={1}
                          style={[styles.cvPillText, active && styles.cvPillTextActive]}>
                          {cv.title || cv.targetRole || 'Role CV'}
                        </Label>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ) : null}
          </View>

          {/* Toast Alert */}
          {toastText ? (
            <View style={styles.toastBanner} accessibilityLiveRegion="polite">
              <CheckCircle2 size={15} color="#B8F23E" strokeWidth={2.4} />
              <Text style={styles.toastText}>{toastText}</Text>
            </View>
          ) : null}

          {/* Stacked Deck Stage or Session Recap Card */}
          <View style={styles.deckContent}>
            <View style={[styles.deckStage, isDesktopFrame && styles.deckStageDesktop]}>
              {isFilteringDeck ? (
                <View style={styles.filteringStateBox} accessibilityLiveRegion="polite">
                  <ActivityIndicator size="small" color="#121212" />
                  <Text style={styles.filteringStateText}>Filtering matches for selected CV...</Text>
                </View>
              ) : selectedCvId && deckJobs.length === 0 ? (
                <View style={styles.filteringStateBox} accessibilityLiveRegion="polite">
                  <Text style={styles.filteringStateTitle}>No unreviewed openings for this CV</Text>
                  <Text style={styles.filteringStateText}>
                    Try viewing all CVs or adjust this Role CV target role in CV Studio.
                  </Text>
                  <Pressable
                    onPress={selectAllCvsDeck}
                    accessibilityRole="button"
                    style={styles.showAllCvsBtn}>
                    <Label style={styles.showAllCvsBtnText}>Show All CVs</Label>
                  </Pressable>
                </View>
              ) : currentJob ? (
                <>
                  {nextJob ? (
                    <Animated.View
                      key={nextJob.id}
                      style={[styles.cardLayer, nextCardAnimatedStyle]}
                      pointerEvents="none"
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants">
                      <MatchDeckCard
                        job={nextJob}
                        score={nextScore}
                        isDesktopWeb={isDesktopFrame}
                        onPressDetails={() => {}}
                      />
                    </Animated.View>
                  ) : null}

                  <SwipeableDeckCard
                    key={currentJob.id}
                    ref={frontCardRef}
                    dragProgressX={frontDragX}
                    swipeThreshold={SWIPE_THRESHOLD}
                    enabled={!isAnimatingExit}
                    onSwipeStart={() => setIsAnimatingExit(true)}
                    onSwipeComplete={commitSwipeAction}>
                    <MatchDeckCard
                      job={currentJob}
                      score={currentScore}
                      isDesktopWeb={isDesktopFrame}
                      onPressDetails={j => setActiveJobDetail(j)}
                    />
                  </SwipeableDeckCard>
                </>
              ) : (
                <MatchDeckEmpty
                  trackedCount={trackedCount}
                  savedJobs={savedJobsInSession}
                  passedCount={passedSessionCount}
                  quotaReached={Boolean(liveQuota && liveQuota.remainingToday <= 0)}
                  quotaLimit={liveQuota?.limit}
                  onSelectJob={j => setActiveJobDetail(j)}
                  onOpenTracker={() => {
                    onClose();
                    router.replace('/jobs' as any);
                  }}
                  onUndoLast={history.length > 0 ? handleUndo : undefined}
                  onResetDeck={handleResetDeck}
                />
              )}
            </View>
          </View>

          {/* Compact Monochrome Circular Dock */}
          {currentJob ? (
            <View style={styles.controlsFooter}>
              <View style={styles.controlsInner}>
                <MatchDeckControls
                  onPass={handlePass}
                  onTrack={handleTrack}
                  onUndo={handleUndo}
                  canUndo={history.length > 0}
                  disabled={isAnimatingExit}
                />
              </View>
              {isDesktopFrame ? (
                <Text style={styles.keyboardHintText}>
                  ← Pass · → Track · Enter Details · Z Undo · Esc Close
                </Text>
              ) : null}
            </View>
          ) : null}

          {/* Job Detail Modal inside Triage */}
          <JobDetailModal
            job={activeJobDetail}
            visible={Boolean(activeJobDetail)}
            onOpenTracker={pipelineItemId => {
              setActiveJobDetail(null);
              onClose();
              router.replace(`/jobs?itemId=${encodeURIComponent(pipelineItemId)}` as any);
            }}
            onClose={() => {
              if (
                activeJobDetail &&
                currentJob?.id === activeJobDetail.id &&
                pipelineItems.some(item => item.job.id === activeJobDetail.id)
              ) {
                vacanciesService
                  .recordDeckAction(activeJobDetail.id, 'save')
                  .then(res => {
                    if (res.data.quota) setLiveQuota(res.data.quota);
                    qc.invalidateQueries({ queryKey: ['vacancies', 'daily-deck'] });
                  })
                  .catch(() => {});
                setHistory(prev => [...prev, { id: activeJobDetail.id, action: 'track' }]);
                setCurrentIndex(prev => prev + 1);
              }
              setActiveJobDetail(null);
            }}
          />
            </SafeAreaView>
          </View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  gestureRoot: {
    flex: 1,
  },
  mobileFullRoot: {
    flex: 1,
    width: '100%',
  },
  desktopBackdrop: {
    backgroundColor: 'rgba(18, 18, 18, 0.52)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  desktopFrame: {
    width: '100%',
    maxWidth: 520,
    maxHeight: 650,
    borderRadius: Radius.xl,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.light.border,
    backgroundColor: Colors.light.background,
    overflow: 'hidden',
  },
  safeArea: {
    flex: 1,
    backgroundColor: '#F4F6F0',
    zIndex: 99999,
  },
  topBarWrapper: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 4,
    alignItems: 'center',
  },
  topBar: {
    width: '100%',
    maxWidth: 440,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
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
    color: '#5A5D54',
    letterSpacing: 0.2,
    fontVariant: ['tabular-nums'],
  },
  cvFilterWrap: {
    width: '100%',
    maxWidth: 440,
    paddingTop: 8,
  },
  cvFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filteringStateBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    borderRadius: Radius.lg,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.border,
    gap: 10,
  },
  filteringStateTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#121212',
    textAlign: 'center',
  },
  filteringStateText: {
    fontSize: 12.5,
    color: '#5A5D54',
    textAlign: 'center',
  },
  showAllCvsBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: Radius.full,
    backgroundColor: '#121212',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  showAllCvsBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cvPill: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  cvPillActive: {
    backgroundColor: '#121212',
    borderColor: '#121212',
  },
  cvPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5A5D54',
  },
  cvPillTextActive: {
    color: '#FFFFFF',
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E6DC',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  closeBtnHover: {
    backgroundColor: '#F4F6F0',
    borderColor: Colors.light.borderStrong,
  },
  toastBanner: {
    position: 'absolute',
    top: 66,
    alignSelf: 'center',
    backgroundColor: '#121212',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: Radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    zIndex: 99,
    boxShadow: '0 4px 10px rgba(0, 0, 0, 0.15)',
  },
  toastText: {
    color: '#B8F23E',
    fontSize: 12,
    fontWeight: '700',
  },
  deckContent: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deckStage: {
    flex: 1,
    width: '100%',
    maxWidth: 448,
    maxHeight: 540,
    position: 'relative',
  },
  deckStageDesktop: {
    maxHeight: 460,
  },
  cardLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  controlsFooter: {
    paddingHorizontal: 20,
    paddingBottom: 18,
    paddingTop: 4,
    alignItems: 'center',
    gap: 8,
  },
  keyboardHintText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.light.textMuted,
    textAlign: 'center',
  },
  controlsInner: {
    width: '100%',
    maxWidth: 440,
  },
  pressedFade: {
    opacity: 0.78,
  },
});
