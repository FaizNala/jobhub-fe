import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as DocumentPicker from 'expo-document-picker';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { AlertCircle, PanelLeft, SquarePen, X } from 'lucide-react-native';
import { useHunterChat } from '../hunter.hooks';
import { useHunterLaunchStore } from '../hunter-launch.store';
import type {
  HunterAttachment,
  HunterFocusContext,
  HunterMentionOption,
} from '../hunter.types';
import { useCvDocuments } from '@/modules/cv-studio';
import { usePipeline } from '@/modules/pipeline';
import { Job, JobDetailModal, useJobs } from '@/modules/vacancies';
import { vacanciesService } from '@/modules/vacancies/vacancies.service';
import { HunterMessageBubble } from './hunter-message-bubble';
import { HunterInputBar } from './hunter-input-bar';
import { HunterSessionDrawer } from './hunter-session-drawer';
import { HunterSessionList } from './hunter-session-list';
import { Body, Heading, Label } from '@/components/atoms/typography';
import { useDockClearance } from '@/components/organisms/floating-dock';
import { Colors, Layout, Radius } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';

export function HunterChatView() {
  const pendingLaunch = useHunterLaunchStore((s) => s.pendingLaunch);

  const {
    sessions,
    activeSessionId,
    activeSession,
    messages,
    isInitialLoading,
    isLoadingMessages,
    isHunting,
    isInsufficientCredits,
    error,
    suggestedPrompts,
    sendMessage,
    stopGeneration,
    retryLastPrompt,
    clearError,
    switchSession,
    createNewSession,
    updateActiveSessionFocus,
    deleteSession,
  } = useHunterChat({ deferInitialLoad: Boolean(pendingLaunch) });

  const { documents: cvDocuments } = useCvDocuments();
  const { allItems: pipelineItems } = usePipeline();
  const { jobs } = useJobs('all', { ignoreFilters: true });

  const [inputText, setInputText] = useState('');
  const [attachedFile, setAttachedFile] = useState<HunterAttachment | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [mentionQuery, setMentionQuery] = useState('');
  const [debouncedMentionQuery, setDebouncedMentionQuery] = useState('');
  const [activeJob, setActiveJob] = useState<Job | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isDesktopSessionsOpen, setIsDesktopSessionsOpen] = useState(true);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const scrollViewRef = useRef<any>(null);
  const shouldAutoScrollRef = useRef(false);
  const isUserDraggingRef = useRef(false);
  const pendingInitialScrollRef = useRef(true);
  const lastContentHeightRef = useRef(0);
  const handleSendRef = useRef<(text: string) => Promise<boolean>>(async () => false);

  const focusContext = activeSession?.focusContext ?? null;

  const { isDesktop, isTablet, contentWidth } = useResponsive();
  const showInlineSessionsPane =
    isDesktop && isDesktopSessionsOpen && contentWidth >= 780;
  const chatMaxWidth = isDesktop
    ? 840
    : isTablet
      ? 760
      : Layout.maxWidthContent;

  const failedLaunchRef = useRef<{
    title: string;
    focus: HunterFocusContext;
    initialDraft?: string;
  } | null>(null);

  useEffect(() => {
    if (!pendingLaunch) return;
    const launch = useHunterLaunchStore.getState().consumeLaunch();
    if (!launch) return;
    const rawTitle = launch.title?.trim() || launch.focus.label || 'New Hunt';
    const title = rawTitle.length > 42 ? `${rawTitle.slice(0, 39)}...` : rawTitle;
    failedLaunchRef.current = { title, focus: launch.focus, initialDraft: launch.initialDraft };
    void createNewSession({ title, focusContext: launch.focus }).then((created) => {
      if (!created) return;
      failedLaunchRef.current = null;
      setInputText(launch.initialDraft ?? '');
      setAttachedFile(null);
      setAttachmentError(null);
    });
  }, [createNewSession, pendingLaunch]);

  useEffect(() => {
    const trimmed = mentionQuery.trim();
    const timer = setTimeout(() => {
      setDebouncedMentionQuery(trimmed);
    }, 220);
    return () => clearTimeout(timer);
  }, [mentionQuery]);

  const { data: serverMentionJobs = [], isFetching: isSearchingMentions } = useQuery({
    queryKey: ['hunter', 'mention-vacancies', debouncedMentionQuery],
    queryFn: async () => {
      const res = await vacanciesService.getAll({
        search: debouncedMentionQuery,
        limit: 12,
      });
      return res.data;
    },
    enabled: debouncedMentionQuery.length >= 2,
    staleTime: 30_000,
  });

  const mergedMentionJobs = useMemo(() => {
    if (serverMentionJobs.length === 0) return jobs;
    const seen = new Set<string>();
    const combined: Job[] = [];
    for (const j of serverMentionJobs) {
      if (!seen.has(j.id)) {
        seen.add(j.id);
        combined.push(j);
      }
    }
    for (const j of jobs) {
      if (!seen.has(j.id)) {
        seen.add(j.id);
        combined.push(j);
      }
    }
    return combined;
  }, [jobs, serverMentionJobs]);

  // Match FloatingDock geometry on mobile/tablet; compact breathing room when Sidebar is active
  const dockClearance = useDockClearance(8, 14);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setIsKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setIsKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    pendingInitialScrollRef.current = true;
    shouldAutoScrollRef.current = false;
    isUserDraggingRef.current = false;
    lastContentHeightRef.current = 0;
  }, [activeSessionId]);

  useEffect(() => {
    if (isLoadingMessages || messages.length === 0 || !pendingInitialScrollRef.current) {
      return;
    }
    pendingInitialScrollRef.current = false;
    const rafId = requestAnimationFrame(() => {
      scrollViewRef.current?.scrollToEnd({ animated: false });
    });
    return () => cancelAnimationFrame(rafId);
  }, [activeSessionId, isLoadingMessages, messages.length]);

  const handlePickAttachment = async () => {
    if (isHunting) return;
    setAttachmentError(null);
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled || !picked.assets || picked.assets.length === 0) {
        return;
      }
      const asset = picked.assets[0];
      if (!asset.name.toLowerCase().endsWith('.pdf')) {
        setAttachmentError('Please choose a PDF CV file.');
        return;
      }
      const byteSize = asset.size ?? asset.file?.size;
      if (typeof byteSize === 'number' && byteSize > 5 * 1024 * 1024) {
        setAttachmentError('PDF file exceeds the 5 MB limit.');
        return;
      }
      setAttachedFile({
        uri: asset.uri,
        name: asset.name,
        mimeType: asset.mimeType,
        size: byteSize,
        file: asset.file,
      });
      Haptics.selectionAsync().catch(() => {});
    } catch {
      setAttachmentError('Could not open document picker.');
    }
  };

  const handleSend = async (text: string): Promise<boolean> => {
    shouldAutoScrollRef.current = true;
    isUserDraggingRef.current = false;
    pendingInitialScrollRef.current = false;
    requestAnimationFrame(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    });
    const fileToSend = attachedFile;
    setAttachmentError(null);
    setAttachedFile(null);
    const ok = await sendMessage(text, fileToSend ?? undefined, focusContext);
    if (!ok && fileToSend) {
      setAttachedFile(fileToSend);
    }
    return ok;
  };

  useEffect(() => {
    handleSendRef.current = handleSend;
  });

  const handleSelectJob = useCallback((job: Job) => {
    setActiveJob(job);
  }, []);

  const handleSelectPrompt = useCallback((prompt: string) => {
    shouldAutoScrollRef.current = true;
    isUserDraggingRef.current = false;
    pendingInitialScrollRef.current = false;
    void handleSendRef.current(prompt);
  }, []);

  const resetComposer = () => {
    setInputText('');
    setAttachedFile(null);
    setAttachmentError(null);
    setMentionQuery('');
    clearError();
  };

  const handleSelectMention = (option: HunterMentionOption) => {
    const prev = focusContext;
    const prevHasRole = Boolean(prev?.pipelineItemId || prev?.vacancyId);
    const prevHasCv = Boolean(prev?.cvDocumentId || prev?.kind === 'cv');

    if (option.kind === 'cv') {
      if (prevHasRole && prev) {
        const rolePart =
          prev.roleLabel ||
          (prev.kind === 'dual' && prev.label.includes(' · ')
            ? prev.label.split(' · ').slice(1).join(' · ')
            : prev.label);
        void updateActiveSessionFocus({
          kind: 'dual',
          cvDocumentId: option.cvDocumentId,
          cvLabel: option.label,
          roleLabel: rolePart,
          pipelineItemId: prev.pipelineItemId,
          vacancyId: prev.vacancyId,
          ...(prev.auditId && prev.cvDocumentId === option.cvDocumentId
            ? { auditId: prev.auditId }
            : {}),
          label: `${option.label} · ${rolePart}`,
        });
        return;
      }
      void updateActiveSessionFocus({
        kind: 'cv',
        cvDocumentId: option.cvDocumentId,
        cvLabel: option.label,
        ...(prev?.auditId && prev.cvDocumentId === option.cvDocumentId
          ? { auditId: prev.auditId }
          : {}),
        label: option.label,
        subtitle: option.subtitle,
      });
      return;
    }

    if (prevHasCv && prev?.cvDocumentId) {
      const cvPart = prev.cvLabel || prev.label;
      void updateActiveSessionFocus({
        kind: 'dual',
        cvDocumentId: prev.cvDocumentId,
        cvLabel: cvPart,
        roleLabel: option.label,
        pipelineItemId: option.pipelineItemId,
        vacancyId: option.vacancyId,
        ...(prev.auditId && prev.vacancyId === option.vacancyId
          ? { auditId: prev.auditId }
          : {}),
        label: `${cvPart} · ${option.label}`,
      });
      return;
    }

    void updateActiveSessionFocus({
      kind: option.kind,
      pipelineItemId: option.pipelineItemId,
      vacancyId: option.vacancyId,
      roleLabel: option.label,
      ...(prev?.auditId && prev.vacancyId === option.vacancyId
        ? { auditId: prev.auditId }
        : {}),
      label: option.label,
      subtitle: option.subtitle,
    });
  };

  const handleClearCvFocus = () => {
    if (!focusContext) return;
    if (focusContext.pipelineItemId || focusContext.vacancyId) {
      const rolePart =
        focusContext.roleLabel ||
        (focusContext.kind === 'dual' && focusContext.label.includes(' · ')
          ? focusContext.label.split(' · ').slice(1).join(' · ')
          : focusContext.label);
      void updateActiveSessionFocus({
        kind: focusContext.pipelineItemId ? 'pipeline' : 'vacancy',
        pipelineItemId: focusContext.pipelineItemId,
        vacancyId: focusContext.vacancyId,
        roleLabel: rolePart,
        label: rolePart,
      });
      return;
    }
    void updateActiveSessionFocus(null);
  };

  const handleClearRoleFocus = () => {
    if (!focusContext) return;
    if (focusContext.cvDocumentId) {
      void updateActiveSessionFocus({
        kind: 'cv',
        cvDocumentId: focusContext.cvDocumentId,
        cvLabel: focusContext.cvLabel,
        label: focusContext.cvLabel || 'Selected CV',
      });
      return;
    }
    void updateActiveSessionFocus(null);
  };

  const handleToggleSessionsPane = () => {
    if (process.env.EXPO_OS === 'ios') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    if (isDesktop) {
      setIsDesktopSessionsOpen(prev => !prev);
    } else {
      setIsDrawerOpen(true);
    }
  };

  const handleNewChat = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    resetComposer();
    createNewSession();
  };

  const lastMessage = messages[messages.length - 1];
  const hasStreamingMsg = messages.some(m => Boolean(m.isStreaming));
  const hasInlinePromptsOnLastMsg = Boolean(
    lastMessage?.role === 'agent' &&
      lastMessage?.suggestedPrompts &&
      lastMessage.suggestedPrompts.length > 0
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <View style={[styles.workspaceBody, isDesktop && styles.workspaceBodyDesktop]}>
        {showInlineSessionsPane ? (
          <View style={styles.desktopSessionsPane}>
            <HunterSessionList
              sessions={sessions}
              activeSessionId={activeSessionId}
              onSelectSession={id => {
                resetComposer();
                switchSession(id);
              }}
              onCreateNewSession={() => {
                resetComposer();
                createNewSession();
              }}
              onDeleteSession={deleteSession}
              title="Sessions"
              surfaceColor="#F7F9F4"
              topPadding={14}
              bottomPadding={16}
            />
          </View>
        ) : null}

        <View style={styles.chatPane}>
          {/* Header Bar */}
          <View style={styles.headerOuter}>
            <View style={[styles.header, { maxWidth: chatMaxWidth }]}>
              <Pressable
                onPress={handleToggleSessionsPane}
                style={state => [
                  styles.headerIconButton,
                  isDesktop && styles.headerIconButtonDesktop,
                  (state as { hovered?: boolean }).hovered && styles.headerIconButtonHovered,
                  state.pressed && styles.headerIconButtonPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={
                  isDesktop
                    ? showInlineSessionsPane
                      ? 'Hide conversation history'
                      : 'Show conversation history'
                    : 'Open conversation history'
                }>
                <PanelLeft size={20} color="#121212" />
              </Pressable>

              <View style={[styles.headerCenter, isDesktop && styles.headerCenterDesktop]}>
                <Heading
                  style={[styles.headerTitle, isDesktop && styles.headerTitleDesktop]}
                  numberOfLines={1}>
                  {activeSession?.title || 'New Hunt'}
                </Heading>
              </View>

              <Pressable
                onPress={handleNewChat}
                style={state => [
                  styles.headerIconButton,
                  isDesktop && styles.headerIconButtonDesktop,
                  (state as { hovered?: boolean }).hovered && styles.headerIconButtonHovered,
                  state.pressed && styles.headerIconButtonPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Start a new chat">
                <SquarePen size={19} color="#121212" />
              </Pressable>
            </View>
          </View>

          <KeyboardAvoidingView
            style={styles.keyboardContainer}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0}>
            {/* Inline Calm Notice + Recovery Action */}
            {error ? (
              <View style={[styles.errorBannerWrap, { maxWidth: chatMaxWidth }]}>
                <View style={styles.errorBanner} accessibilityLiveRegion="polite">
                  <AlertCircle size={16} color="#7A5806" />
                  <Body style={styles.errorBannerText}>{error}</Body>
                  <Pressable
                    onPress={() => {
                      if (isInsufficientCredits) {
                        clearError();
                        router.push('/billing' as any);
                      } else if (failedLaunchRef.current) {
                        const failed = failedLaunchRef.current;
                        void createNewSession({
                          title: failed.title,
                          focusContext: failed.focus,
                        }).then((created) => {
                          if (!created) return;
                          failedLaunchRef.current = null;
                          setInputText(failed.initialDraft ?? '');
                          setAttachedFile(null);
                          setAttachmentError(null);
                        });
                      } else {
                        retryLastPrompt();
                      }
                    }}
                    style={state => [
                      styles.errorRetryBtn,
                      state.pressed && styles.pressedFade,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={isInsufficientCredits ? 'Top up credits in Billing' : 'Retry failed action'}>
                    <Label style={styles.errorRetryText}>
                      {isInsufficientCredits ? 'TOP UP' : 'RETRY'}
                    </Label>
                  </Pressable>
                  <Pressable
                    onPress={clearError}
                    style={state => [
                      styles.errorDismissBtn,
                      state.pressed && styles.pressedFade,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Dismiss error">
                    <X size={15} color="#7A5806" />
                  </Pressable>
                </View>
              </View>
            ) : null}

            {/* Messages Stream */}
            <ScrollView
              ref={scrollViewRef}
              style={styles.messagesScroll}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              scrollEventThrottle={100}
              onScrollBeginDrag={() => {
                isUserDraggingRef.current = true;
                shouldAutoScrollRef.current = false;
                pendingInitialScrollRef.current = false;
              }}
              onScrollEndDrag={event => {
                isUserDraggingRef.current = false;
                const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
                const isNearBottom =
                  contentOffset.y + layoutMeasurement.height >= contentSize.height - 48;
                shouldAutoScrollRef.current = isHunting && isNearBottom;
              }}
              onMomentumScrollEnd={event => {
                isUserDraggingRef.current = false;
                const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
                const isNearBottom =
                  contentOffset.y + layoutMeasurement.height >= contentSize.height - 48;
                shouldAutoScrollRef.current = isHunting && isNearBottom;
              }}
              onScroll={event => {
                const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
                const isNearBottom =
                  contentOffset.y + layoutMeasurement.height >= contentSize.height - 56;
                if (!isNearBottom) {
                  shouldAutoScrollRef.current = false;
                } else if (!isUserDraggingRef.current && isHunting) {
                  shouldAutoScrollRef.current = true;
                }
              }}
              onContentSizeChange={(_width, height) => {
                const delta = Math.abs(height - lastContentHeightRef.current);
                if (delta < 8) {
                  return;
                }
                lastContentHeightRef.current = height;
                if (isHunting && shouldAutoScrollRef.current && !isUserDraggingRef.current) {
                  scrollViewRef.current?.scrollToEnd({ animated: false });
                }
              }}
              contentContainerStyle={styles.scrollContent}>
              <View style={[styles.streamWrapper, { maxWidth: chatMaxWidth }]}>
                {(isInitialLoading || isLoadingMessages) && messages.length === 0 ? (
                  <View style={styles.stateBox} accessibilityLiveRegion="polite">
                    <ActivityIndicator size="small" color="#121212" />
                    <Body style={styles.stateBody}>Loading your Hunter workspace...</Body>
                  </View>
                ) : messages.length === 0 ? (
                  <View style={styles.stateBox}>
                    <Heading style={styles.stateTitle}>Start a new career hunt</Heading>
                    <Body style={styles.stateBody}>
                      Describe the role, work setup, or compensation range you want to explore.
                    </Body>
                  </View>
                ) : (
                  messages.map((msg, index) => (
                    <HunterMessageBubble
                      key={msg.id}
                      message={msg}
                      isLatestMessage={index === messages.length - 1}
                      isSessionHunting={isHunting}
                      onSelectJob={handleSelectJob}
                      onSelectPrompt={handleSelectPrompt}
                    />
                  ))
                )}

                {/* Minimalist scouting indicator before live ticker steps arrive */}
                {isHunting && !hasStreamingMsg ? (
                  <View style={styles.huntingIndicatorRow} accessibilityLiveRegion="polite">
                    <View style={styles.huntingBadge}>
                      <View style={styles.huntingPulseDot} />
                      <Body style={styles.huntingText}>Scouting opportunities...</Body>
                    </View>
                  </View>
                ) : null}
              </View>
            </ScrollView>

            {/* Input Bar (Synced with FloatingDock bottom clearance on mobile/tablet) */}
            <View
              style={[
                styles.inputWrapper,
                { maxWidth: chatMaxWidth, paddingBottom: isKeyboardVisible ? 8 : dockClearance },
              ]}>
              <HunterInputBar
                value={inputText}
                onChangeText={setInputText}
                onSend={handleSend}
                onStop={stopGeneration}
                isHunting={isHunting}
                suggestedPrompts={hasInlinePromptsOnLastMsg ? [] : suggestedPrompts}
                onSelectPrompt={handleSelectPrompt}
                attachment={attachedFile}
                onPickAttachment={handlePickAttachment}
                onClearAttachment={() => {
                  setAttachedFile(null);
                  setAttachmentError(null);
                }}
                attachmentError={attachmentError}
                focusContext={focusContext}
                onClearFocusContext={() => {
                  void updateActiveSessionFocus(null);
                }}
                onClearCvFocus={handleClearCvFocus}
                onClearRoleFocus={handleClearRoleFocus}
                cvDocuments={cvDocuments}
                pipelineItems={pipelineItems}
                jobs={mergedMentionJobs}
                onSelectMention={handleSelectMention}
                onMentionQueryChange={setMentionQuery}
                isSearchingMentions={isSearchingMentions}
              />
            </View>
          </KeyboardAvoidingView>
        </View>
      </View>

      {/* Detail Modal */}
      <JobDetailModal
        job={activeJob}
        visible={Boolean(activeJob)}
        onClose={() => setActiveJob(null)}
      />

      {/* Mobile / Tablet History Drawer */}
      <HunterSessionDrawer
        visible={!isDesktop && isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={id => {
          resetComposer();
          switchSession(id);
        }}
        onCreateNewSession={() => {
          resetComposer();
          createNewSession();
        }}
        onDeleteSession={deleteSession}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    minHeight: 0,
    backgroundColor: Colors.light.background,
  },
  workspaceBody: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
  },
  workspaceBodyDesktop: {
    flexDirection: 'row',
  },
  desktopSessionsPane: {
    width: 268,
    flexShrink: 0,
    minHeight: 0,
    backgroundColor: '#F7F9F4',
    borderRightWidth: 1,
    borderRightColor: Colors.light.border,
  },
  chatPane: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
  },
  headerOuter: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.border,
    backgroundColor: Colors.light.background,
  },
  header: {
    width: '100%',
    maxWidth: Layout.maxWidthContent,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    minHeight: 52,
  },
  headerIconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.full,
    ...(process.env.EXPO_OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  headerIconButtonDesktop: {
    borderRadius: Radius.full,
  },
  headerIconButtonHovered: {
    backgroundColor: Colors.light.card,
  },
  headerIconButtonPressed: {
    backgroundColor: '#EAEFE2',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  headerCenterDesktop: {
    alignItems: 'flex-start',
    paddingHorizontal: 8,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#121212',
    textAlign: 'center',
  },
  headerTitleDesktop: {
    fontSize: 15,
    textAlign: 'left',
  },
  keyboardContainer: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
  },
  messagesScroll: {
    flex: 1,
    minHeight: 0,
  },
  errorBannerWrap: {
    width: '100%',
    maxWidth: Layout.maxWidthContent,
    alignSelf: 'center',
    paddingHorizontal: Layout.gutterMobile,
    paddingTop: 10,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF8E1',
    borderWidth: 1,
    borderColor: '#F3E3A7',
    borderRadius: Radius.sm,
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 4,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#7A5806',
  },
  errorRetryBtn: {
    minHeight: 44,
    paddingHorizontal: 10,
    justifyContent: 'center',
    borderRadius: Radius.sm,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  errorRetryText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#7A5806',
    letterSpacing: 0.4,
  },
  errorDismissBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  scrollContent: {
    paddingTop: 12,
    paddingBottom: 24,
  },
  streamWrapper: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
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
  huntingIndicatorRow: {
    paddingHorizontal: Layout.gutterMobile,
    marginVertical: 8,
  },
  huntingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EFF3E8',
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.border,
    paddingHorizontal: 14,
    paddingVertical: 7,
    alignSelf: 'flex-start',
  },
  huntingPulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#15803D',
  },
  huntingText: {
    fontSize: 12,
    color: '#5A5D54',
    fontWeight: '600',
  },
  inputWrapper: {
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  pressedFade: {
    opacity: 0.78,
  },
});
