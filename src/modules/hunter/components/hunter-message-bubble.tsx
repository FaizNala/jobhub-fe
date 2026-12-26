import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Briefcase, Check, CheckCircle2, Copy, ExternalLink, FileText } from 'lucide-react-native';
import {
  extractCvTailoredUpdatesFromSteps,
  extractCvUpdateFromSteps,
  extractPipelineUpdatesFromSteps,
  isPreferencesOnlyCvUpdate,
  isTrivialPlanOnlySteps,
  parseUserMessageDisplay,
} from '../hunter.mapper';
import { copyTextToClipboard } from '../hunter-clipboard.utils';
import { HunterMessage } from '../hunter.types';
import { copyEmailDraft, openDraftInGmail } from '@/modules/pipeline/email-draft.actions';
import { hasEmailDraftContent } from '@/modules/pipeline/email-draft.utils';
import { Job } from '@/modules/vacancies/vacancies.types';
import { HunterStatusTicker } from './hunter-status-ticker';
import { HunterMarkdownText } from './hunter-markdown-text';
import { InChatJobCard } from './in-chat-job-card';
import { Body, Label } from '@/components/atoms/typography';
import { Colors, ControlPresets, Layout, Radius, SurfacePresets } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';

interface HunterMessageBubbleProps {
  message: HunterMessage;
  isFirstMessage?: boolean;
  isLatestMessage?: boolean;
  isSessionHunting?: boolean;
  onSelectJob?: (job: Job) => void;
  onSelectPrompt?: (prompt: string) => void;
}

export const HunterMessageBubble = React.memo(function HunterMessageBubble({
  message,
  isFirstMessage = false,
  isLatestMessage = false,
  isSessionHunting = false,
  onSelectJob,
  onSelectPrompt,
}: HunterMessageBubbleProps) {
  const isUser = message.role === 'user';
  const { isTabletUp, isDesktop } = useResponsive();
  const cvUpdate = !isUser ? extractCvUpdateFromSteps(message.steps) : null;
  const cvTailoredUpdates = !isUser ? extractCvTailoredUpdatesFromSteps(message.steps) : [];
  const isPrefsOnlyUpdate = cvUpdate ? isPreferencesOnlyCvUpdate(cvUpdate) : false;
  const pipelineUpdates = !isUser ? extractPipelineUpdatesFromSteps(message.steps) : [];
  const [copiedDraftKey, setCopiedDraftKey] = useState<string | null>(null);
  const [copiedReply, setCopiedReply] = useState(false);

  useEffect(() => {
    if (!copiedDraftKey) return;
    const timer = setTimeout(() => setCopiedDraftKey(null), 1800);
    return () => clearTimeout(timer);
  }, [copiedDraftKey]);

  useEffect(() => {
    if (!copiedReply) return;
    const timer = setTimeout(() => setCopiedReply(false), 1800);
    return () => clearTimeout(timer);
  }, [copiedReply]);

  const parsedUserContent = isUser
    ? parseUserMessageDisplay(message.content, message)
    : { attachedPdfName: null, focusedRoleLabel: null, focusedCvLabel: null, bodyText: message.content };
  const hasBodyText = parsedUserContent.bodyText.trim().length > 0;
  const showTicker =
    !isUser &&
    Boolean(message.steps && message.steps.length > 0) &&
    (Boolean(message.isStreaming) || !isTrivialPlanOnlySteps(message.steps));
  const showInlinePrompts =
    !isUser &&
    isLatestMessage &&
    !isSessionHunting &&
    !message.isStreaming &&
    Boolean(message.suggestedPrompts && message.suggestedPrompts.length > 0);

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const handlePromptPress = (prompt: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (onSelectPrompt) onSelectPrompt(prompt);
  };

  const showFooterCopy =
    !isUser &&
    !message.isStreaming &&
    hasBodyText &&
    !(isFirstMessage && !message.steps?.length && !message.jobs?.length);

  return (
    <View
      style={[
        styles.rowContainer,
        isUser ? styles.rowUser : styles.rowAgent,
      ]}>
      <View
        style={[
          styles.bubbleWrapper,
          isUser
            ? [styles.bubbleWrapperUser, isDesktop && styles.bubbleWrapperDesktopUser]
            : styles.bubbleWrapperAgent,
        ]}>
        {/* Live / Collapsible Activity Indicator ABOVE response */}
        {showTicker ? (
          <View style={styles.tickerContainer}>
            <HunterStatusTicker steps={message.steps!} isHunting={Boolean(message.isStreaming)} />
          </View>
        ) : null}

        {/* Main Text Content */}
        {isUser || hasBodyText ? (
          <View
            style={[
              styles.bubbleCard,
              isUser ? styles.bubbleCardUser : styles.bubbleCardAgent,
            ]}>
            {isUser && parsedUserContent.attachedPdfName ? (
              <View style={styles.userAttachmentPill}>
                <FileText size={13} color="#B8F23E" />
                <Label style={styles.userAttachmentName} numberOfLines={1}>
                  {parsedUserContent.attachedPdfName}
                </Label>
              </View>
            ) : null}

            {isUser && parsedUserContent.focusedCvLabel ? (
              <View style={styles.userAttachmentPill}>
                <FileText size={13} color="#B8F23E" />
                <Label style={styles.userAttachmentName} numberOfLines={1}>
                  {parsedUserContent.focusedCvLabel}
                </Label>
              </View>
            ) : null}

            {isUser && parsedUserContent.focusedRoleLabel ? (
              <View style={styles.userAttachmentPill}>
                <Briefcase size={13} color="#B8F23E" />
                <Label style={styles.userAttachmentName} numberOfLines={1}>
                  {parsedUserContent.focusedRoleLabel}
                </Label>
              </View>
            ) : null}

            {hasBodyText ? (
              isUser ? (
                <Body style={[styles.messageText, styles.messageTextUser]}>
                  {parsedUserContent.bodyText}
                </Body>
              ) : (
                <HunterMarkdownText
                  content={parsedUserContent.bodyText}
                  isStreaming={Boolean(message.isStreaming)}
                />
              )
            ) : null}

            {isUser ? (
              <Label style={[styles.timestampText, styles.timestampUser]}>
                {formatTime(message.timestamp)}
              </Label>
            ) : null}
          </View>
        ) : null}

        {/* Calm CV Studio Update Summary Card */}
        {cvUpdate ? (
          <View style={styles.cvUpdateCard}>
            <View style={styles.cvUpdateHeaderRow}>
              <View style={styles.cvUpdateTitleGroup}>
                <View style={styles.cvUpdateBadge}>
                  <CheckCircle2 size={14} color="#2F4F00" />
                </View>
                <View style={styles.cvUpdateTextCol}>
                  <Body style={styles.cvUpdateTitle}>
                    {isPrefsOnlyUpdate ? 'Preferences Updated' : 'CV Studio Updated'}
                  </Body>
                  {cvUpdate.summaryItems.length > 0 ? (
                    <Body style={styles.cvUpdateSummaryLine}>
                      {cvUpdate.summaryItems
                        .map((item) => item.replace(/^updated\s+/i, '').trim())
                        .filter(Boolean)
                        .join(' · ')}
                    </Body>
                  ) : null}
                </View>
              </View>

              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  if (isPrefsOnlyUpdate) {
                    router.push('/profile' as any);
                    return;
                  }
                  const target = cvUpdate.cvDocumentId
                    ? `/cv?cvId=${encodeURIComponent(cvUpdate.cvDocumentId)}&view=preview`
                    : '/cv?view=preview';
                  router.push(target as any);
                }}
                style={(state) => [
                  styles.cvStudioLinkBtn,
                  (state as { hovered?: boolean }).hovered && styles.promptPillHovered,
                  state.pressed && styles.promptPillPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={isPrefsOnlyUpdate ? 'Open Profile' : 'Open CV Studio'}
              >
                <Label style={styles.cvStudioLinkText}>
                  {isPrefsOnlyUpdate ? 'Open Profile' : 'Open CV Studio'}
                </Label>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Tailored CV Cards */}
        {cvTailoredUpdates.map((tailored, idx) => {
          const cardKey = `tailored-${tailored.cvDocumentId}-${idx}`;
          const subtitle = [tailored.title, tailored.company].filter(Boolean).join(' · ');
          const hasAtsDelta =
            typeof tailored.atsBefore === 'number' && typeof tailored.atsAfter === 'number';
          return (
            <View key={cardKey} style={styles.cvUpdateCard}>
              <View style={styles.cvUpdateHeaderRow}>
                <View style={styles.cvUpdateTitleGroup}>
                  <View style={styles.cvUpdateBadge}>
                    <FileText size={14} color="#2F4F00" />
                  </View>
                  <View style={styles.cvUpdateTextCol}>
                    <View style={styles.cardTitleBadgeRow}>
                      <Body style={styles.cvUpdateTitle}>
                        {tailored.updatedExisting ? 'Tailored CV Refreshed' : 'Tailored CV Created'}
                      </Body>
                      {hasAtsDelta ? (
                        <Label style={styles.cvUpdateModePill}>
                          {`ATS ${tailored.atsBefore}% -> ${tailored.atsAfter}%`}
                        </Label>
                      ) : null}
                    </View>
                    {subtitle ? (
                      <Body style={styles.trackerRoleSubtitle} numberOfLines={2}>
                        {subtitle}
                      </Body>
                    ) : null}
                  </View>
                </View>

                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    router.push(`/cv?cvId=${encodeURIComponent(tailored.cvDocumentId)}&view=preview` as any);
                  }}
                  style={(state) => [
                    styles.cvStudioLinkBtn,
                    (state as { hovered?: boolean }).hovered && styles.promptPillHovered,
                    state.pressed && styles.promptPillPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Open Tailored CV"
                >
                  <Label style={styles.cvStudioLinkText}>Open Tailored CV</Label>
                </Pressable>
              </View>

              {tailored.suggestedSkillsToConfirm.length > 0 ? (
                <Body style={styles.draftMiniBody} numberOfLines={2}>
                  {`Suggested to confirm: ${tailored.suggestedSkillsToConfirm.slice(0, 5).join(', ')}`}
                </Body>
              ) : null}

              {!tailored.verified && tailored.unverifiedClaims.length > 0 ? (
                <Body style={styles.tailorWarnText} numberOfLines={2}>
                  {`Review numeric claim(s): ${tailored.unverifiedClaims.slice(0, 4).join(', ')}`}
                </Body>
              ) : null}
            </View>
          );
        })}

        {/* Tracker Update Cards */}
        {pipelineUpdates.map((upd, idx) => {
          const cardKey = `${upd.pipelineItemId || upd.vacancyId}-${idx}`;
          const draftReady = hasEmailDraftContent(upd.emailDraft);
          const isCopied = copiedDraftKey === cardKey;
          const subtitle = [upd.title, upd.company].filter(Boolean).join(' · ');
          const cardTitle =
            upd.action === 'added'
              ? 'Added to Tracker'
              : upd.action === 'removed'
                ? 'Removed from Tracker'
                : 'Tracker Updated';

          return (
            <View key={cardKey} style={styles.cvUpdateCard}>
              <View style={styles.cvUpdateHeaderRow}>
                <View style={styles.cvUpdateTitleGroup}>
                  <View style={styles.cvUpdateBadge}>
                    <CheckCircle2 size={14} color="#2F4F00" />
                  </View>
                  <View style={styles.cvUpdateTextCol}>
                    <View style={styles.cardTitleBadgeRow}>
                      <Body style={styles.cvUpdateTitle}>{cardTitle}</Body>
                      <Label style={styles.cvUpdateModePill}>
                        {upd.action === 'removed' ? 'REMOVED' : upd.stage.toUpperCase()}
                      </Label>
                    </View>
                    {subtitle ? (
                      <Body style={styles.trackerRoleSubtitle} numberOfLines={2}>
                        {subtitle}
                      </Body>
                    ) : null}
                    {upd.summaryItems.length > 0 ? (
                      <Body style={styles.cvUpdateSummaryLine}>
                        {upd.summaryItems.join(' · ')}
                      </Body>
                    ) : null}
                  </View>
                </View>

                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    router.push('/jobs' as any);
                  }}
                  style={(state) => [
                    styles.cvStudioLinkBtn,
                    (state as { hovered?: boolean }).hovered && styles.promptPillHovered,
                    state.pressed && styles.promptPillPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Open Application Tracker"
                >
                  <Label style={styles.cvStudioLinkText}>Open Tracker</Label>
                </Pressable>
              </View>

              {draftReady && upd.emailDraft ? (
                <View style={styles.draftMiniBox}>
                  {upd.emailDraft.subject ? (
                    <Label style={styles.draftMiniSubject} numberOfLines={1}>
                      {`Subject: ${upd.emailDraft.subject}`}
                    </Label>
                  ) : null}
                  {upd.emailDraft.body ? (
                    <Body style={styles.draftMiniBody} numberOfLines={2}>
                      {upd.emailDraft.body}
                    </Body>
                  ) : null}
                  <View style={styles.draftMiniActions}>
                    <Pressable
                      onPress={() => {
                        void openDraftInGmail(upd.emailDraft!).then((res) => {
                          if (res.copiedFullDraft) setCopiedDraftKey(cardKey);
                        });
                      }}
                      style={(state) => [
                        styles.draftMiniBtn,
                        styles.draftMiniGmailBtn,
                        state.pressed && styles.promptPillPressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Open generated email draft in Gmail"
                    >
                      <ExternalLink size={13} color="#121212" />
                      <Label style={styles.draftMiniBtnText}>Open in Gmail</Label>
                    </Pressable>

                    <Pressable
                      onPress={() => {
                        void copyEmailDraft(upd.emailDraft!).then((ok) => {
                          if (ok) {
                            Haptics.selectionAsync().catch(() => {});
                            setCopiedDraftKey(cardKey);
                          }
                        });
                      }}
                      style={(state) => [
                        styles.draftMiniBtn,
                        state.pressed && styles.promptPillPressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Copy generated email draft"
                    >
                      {isCopied ? (
                        <Check size={13} color="#2F4F00" />
                      ) : (
                        <Copy size={13} color="#121212" />
                      )}
                      <Label style={styles.draftMiniBtnText}>
                        {isCopied ? 'Copied' : 'Copy'}
                      </Label>
                    </Pressable>
                  </View>
                </View>
              ) : null}
            </View>
          );
        })}

        {/* Embedded Job Cards */}
        {!isUser && message.jobs && message.jobs.length > 0 ? (
          <View
            style={[
              styles.attachmentContainer,
              message.jobs.length > 1 && isTabletUp && process.env.EXPO_OS === 'web'
                ? styles.jobsGridWeb
                : null,
            ]}>
            {message.jobs.map(job => (
              <InChatJobCard
                key={job.id}
                job={job}
                onViewDetail={onSelectJob}
              />
            ))}
          </View>
        ) : null}

        {/* Quiet Assistant Footer placed cleanly at the BOTTOM of the response */}
        {!isUser && !message.isStreaming && hasBodyText ? (
          <View style={styles.agentFooterRow}>
            <Label style={styles.timestampAgent}>{formatTime(message.timestamp)}</Label>
            {showFooterCopy ? (
              <Pressable
                onPress={() => {
                  void copyTextToClipboard(parsedUserContent.bodyText).then((ok) => {
                    if (ok) {
                      Haptics.selectionAsync().catch(() => {});
                      setCopiedReply(true);
                    }
                  });
                }}
                style={(state) => [
                  styles.copyReplyBtn,
                  (state as { hovered?: boolean }).hovered && styles.copyReplyBtnHovered,
                  state.pressed && styles.promptPillPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Copy assistant response"
              >
                {copiedReply ? (
                  <Check size={12} color="#2F4F00" />
                ) : (
                  <Copy size={12} color="#5A5D54" />
                )}
                <Label style={[styles.copyReplyText, copiedReply && styles.copyReplyTextDone]}>
                  {copiedReply ? 'Copied' : 'Copy'}
                </Label>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* Suggested Follow-up Chips on Latest Completed Reply Only */}
        {showInlinePrompts ? (
          <View style={styles.promptsContainer}>
            <View style={[styles.promptsList, isTabletUp && styles.promptsListWrap]}>
              {message.suggestedPrompts!.map(prompt => (
                <Pressable
                  key={prompt}
                  onPress={() => handlePromptPress(prompt)}
                  style={state => [
                    styles.promptPill,
                    isTabletUp && styles.promptPillInline,
                    (state as { hovered?: boolean }).hovered && styles.promptPillHovered,
                    state.pressed && styles.promptPillPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={prompt}>
                  <Body style={styles.promptPillText}>{prompt}</Body>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  rowContainer: {
    marginVertical: 4,
    paddingHorizontal: Layout.gutterMobile,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  rowUser: {
    justifyContent: 'flex-end',
  },
  rowAgent: {
    justifyContent: 'flex-start',
  },
  bubbleWrapper: {
    minWidth: 0,
  },
  bubbleWrapperUser: {
    maxWidth: '82%',
    alignItems: 'flex-end',
  },
  bubbleWrapperDesktopUser: {
    maxWidth: '72%',
  },
  bubbleWrapperAgent: {
    alignItems: 'flex-start',
    flex: 1,
    maxWidth: '100%',
    gap: 6,
  },
  bubbleCard: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 15,
    borderCurve: 'continuous',
  },
  bubbleCardUser: {
    backgroundColor: '#121212',
    borderBottomRightRadius: 4,
  },
  bubbleCardAgent: {
    ...SurfacePresets.cardStatic,
    width: '100%',
    borderBottomLeftRadius: 4,
    paddingHorizontal: 16,
    paddingVertical: 13,
    minWidth: 0,
    maxWidth: '100%',
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
  },
  messageTextUser: {
    color: '#FFFFFF',
  },
  userAttachmentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginBottom: 6,
    alignSelf: 'flex-start',
  },
  userAttachmentName: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#EFFCD3',
    maxWidth: 200,
  },
  timestampText: {
    fontSize: 10.5,
    marginTop: 5,
    alignSelf: 'flex-end',
  },
  timestampUser: {
    color: '#A0A398',
  },
  timestampAgent: {
    fontSize: 11,
    color: '#5A5D54',
  },
  agentFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 2,
  },
  copyReplyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 10,
    borderRadius: Radius.sm,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  copyReplyBtnHovered: {
    backgroundColor: '#EAEFE2',
  },
  copyReplyText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#5A5D54',
  },
  copyReplyTextDone: {
    color: '#2F4F00',
  },
  tickerContainer: {
    width: '100%',
  },
  attachmentContainer: {
    width: '100%',
    marginTop: 2,
  },
  jobsGridWeb: {
    ...(process.env.EXPO_OS === 'web'
      ? ({
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 10,
        } as any)
      : null),
  },
  promptsContainer: {
    width: '100%',
    marginTop: 6,
    gap: 4,
  },
  promptsList: {
    gap: 4,
  },
  promptsListWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  promptPill: {
    ...ControlPresets.secondaryOutline,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  promptPillInline: {
    maxWidth: '100%',
    borderRadius: Radius.full,
    minHeight: 44,
    paddingVertical: 10,
  },
  promptPillHovered: {
    backgroundColor: Colors.light.background,
    borderColor: Colors.light.text,
  },
  promptPillPressed: {
    backgroundColor: '#EFF3E8',
    borderColor: '#B8F23E',
  },
  promptPillText: {
    fontSize: 11.5,
    lineHeight: 16,
    color: '#121212',
    fontWeight: '600',
  },
  cvUpdateCard: {
    ...SurfacePresets.cardStatic,
    width: '100%',
    marginTop: 4,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    padding: 13,
    gap: 10,
  },
  cvUpdateHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
  },
  cvUpdateTitleGroup: {
    flex: 1,
    minWidth: 180,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  cvUpdateTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  cardTitleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  cvUpdateBadge: {
    width: 24,
    height: 24,
    borderRadius: Radius.full,
    backgroundColor: '#EFFCD3',
    borderWidth: 1,
    borderColor: '#B8F23E',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
    flexShrink: 0,
  },
  cvUpdateTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#121212',
  },
  cvUpdateSummaryLine: {
    fontSize: 12,
    lineHeight: 17,
    color: '#5A5D54',
  },
  cvUpdateModePill: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
    color: '#2F4F00',
    backgroundColor: '#EFFCD3',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.xs,
  },
  cvStudioLinkBtn: {
    ...ControlPresets.secondaryOutline,
    minHeight: 44,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    flexShrink: 0,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  cvStudioLinkText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#121212',
  },
  trackerRoleSubtitle: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#343830',
  },
  draftMiniBox: {
    backgroundColor: '#F8F9F5',
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.sm,
    borderCurve: 'continuous',
    padding: 10,
    gap: 6,
  },
  draftMiniSubject: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#121212',
  },
  draftMiniBody: {
    fontSize: 11.5,
    lineHeight: 16,
    color: '#5A5D54',
  },
  tailorWarnText: {
    fontSize: 11.5,
    lineHeight: 16,
    color: '#92400E',
    fontWeight: '600',
  },
  draftMiniActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  draftMiniBtn: {
    ...ControlPresets.secondaryOutline,
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  draftMiniGmailBtn: {
    backgroundColor: '#EFFCD3',
    borderColor: '#B8F23E',
  },
  draftMiniBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#121212',
  },
});
