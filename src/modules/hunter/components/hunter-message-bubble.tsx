import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { ArrowUpRight, Bot, Check, CheckCircle2, Copy, ExternalLink, FileText } from 'lucide-react-native';
import {
  extractCvUpdateFromSteps,
  extractPipelineUpdatesFromSteps,
  isPreferencesOnlyCvUpdate,
} from '../hunter.mapper';
import { HunterMessage } from '../hunter.types';
import { copyEmailDraft, openDraftInGmail } from '@/modules/pipeline/email-draft.actions';
import { hasEmailDraftContent } from '@/modules/pipeline/email-draft.utils';
import { Job } from '@/modules/vacancies/vacancies.types';
import { HunterStatusTicker } from './hunter-status-ticker';
import { InChatJobCard } from './in-chat-job-card';
import { Body, Label } from '@/components/atoms/typography';
import { Colors, ControlPresets, Layout, Radius, SurfacePresets } from '@/constants/theme';

interface HunterMessageBubbleProps {
  message: HunterMessage;
  onSelectJob?: (job: Job) => void;
  onSelectPrompt?: (prompt: string) => void;
}

function splitAttachedPdfPrefix(content: string): {
  attachedPdfName: string | null;
  bodyText: string;
} {
  const match = content.match(/^\[Attached PDF:\s*([^\]]+)\](?:\r?\n)?([\s\S]*)$/);
  if (!match) {
    return { attachedPdfName: null, bodyText: content };
  }
  return {
    attachedPdfName: match[1].trim() || 'resume.pdf',
    bodyText: match[2].trim(),
  };
}

export function HunterMessageBubble({
  message,
  onSelectJob,
  onSelectPrompt,
}: HunterMessageBubbleProps) {
  const isUser = message.role === 'user';
  const cvUpdate = !isUser ? extractCvUpdateFromSteps(message.steps) : null;
  const isPrefsOnlyUpdate = cvUpdate ? isPreferencesOnlyCvUpdate(cvUpdate) : false;
  const pipelineUpdates = !isUser ? extractPipelineUpdatesFromSteps(message.steps) : [];
  const [copiedDraftKey, setCopiedDraftKey] = useState<string | null>(null);

  useEffect(() => {
    if (!copiedDraftKey) return;
    const timer = setTimeout(() => setCopiedDraftKey(null), 1800);
    return () => clearTimeout(timer);
  }, [copiedDraftKey]);

  const parsedUserContent = isUser
    ? splitAttachedPdfPrefix(message.content)
    : { attachedPdfName: null, bodyText: message.content };

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const handlePromptPress = (prompt: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (onSelectPrompt) onSelectPrompt(prompt);
  };

  return (
    <View
      style={[
        styles.rowContainer,
        isUser ? styles.rowUser : styles.rowAgent,
      ]}>
      {/* Agent Avatar Icon */}
      {!isUser ? (
        <View style={styles.agentAvatarBox} accessibilityElementsHidden>
          <Bot size={15} color="#121212" />
        </View>
      ) : null}

      <View
        style={[
          styles.bubbleWrapper,
          isUser ? styles.bubbleWrapperUser : styles.bubbleWrapperAgent,
        ]}>
        {/* Main Text Content */}
        {isUser || parsedUserContent.bodyText.trim().length > 0 ? (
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

            {parsedUserContent.bodyText.trim().length > 0 ? (
              <Body
                style={[
                  styles.messageText,
                  isUser ? styles.messageTextUser : styles.messageTextAgent,
                ]}>
                {parsedUserContent.bodyText}
              </Body>
            ) : null}

            {/* Timestamp Indicator */}
            <Label
              style={[
                styles.timestampText,
                isUser ? styles.timestampUser : styles.timestampAgent,
              ]}>
              {formatTime(message.timestamp)}
            </Label>
          </View>
        ) : null}

        {/* Telemetry Status Steps */}
        {!isUser && message.steps && message.steps.length > 0 ? (
          <View style={styles.attachmentContainer}>
            <HunterStatusTicker steps={message.steps} isHunting={Boolean(message.isStreaming)} />
          </View>
        ) : null}

        {/* Quiet CV Studio Update Summary Card */}
        {cvUpdate ? (
          <View style={styles.cvUpdateCard}>
            <View style={styles.cvUpdateTopRow}>
              <View style={styles.cvUpdateTitleRow}>
                <View style={styles.cvUpdateBadge}>
                  <CheckCircle2 size={14} color="#2F4F00" />
                </View>
                <Body style={styles.cvUpdateTitle}>
                  {isPrefsOnlyUpdate ? 'Preferences Updated' : 'CV Studio Updated'}
                </Body>
              </View>
              <Label style={styles.cvUpdateModePill}>
                {cvUpdate.mode === 'replace' ? 'REPLACED' : 'MERGED'}
              </Label>
            </View>

            {cvUpdate.summaryItems.length > 0 ? (
              <View style={styles.cvUpdateSummaryWrap}>
                {cvUpdate.summaryItems.map((item) => (
                  <Label key={item} style={styles.cvUpdateSummaryChip}>
                    {item}
                  </Label>
                ))}
              </View>
            ) : null}

            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                router.push((isPrefsOnlyUpdate ? '/profile' : '/cv') as any);
              }}
              style={(state) => [
                styles.cvStudioLinkBtn,
                state.pressed && styles.promptPillPressed,
                Platform.OS === 'web' && (state as { focused?: boolean }).focused
                  ? styles.webFocusRing
                  : null,
              ]}
              accessibilityRole="button"
              accessibilityLabel={isPrefsOnlyUpdate ? 'Open Profile' : 'Open CV Studio'}
            >
              <Label style={styles.cvStudioLinkText}>
                {isPrefsOnlyUpdate ? 'Open Profile' : 'Open CV Studio'}
              </Label>
              <ArrowUpRight size={14} color="#121212" />
            </Pressable>
          </View>
        ) : null}

        {/* Tracker / Pipeline Update Cards */}
        {pipelineUpdates.map((upd, idx) => {
          const cardKey = `${upd.pipelineItemId || upd.vacancyId}-${idx}`;
          const draftReady = hasEmailDraftContent(upd.emailDraft);
          const isCopied = copiedDraftKey === cardKey;
          const subtitle = [upd.title, upd.company].filter(Boolean).join(' · ');

          return (
            <View key={cardKey} style={styles.cvUpdateCard}>
              <View style={styles.cvUpdateTopRow}>
                <View style={styles.cvUpdateTitleRow}>
                  <View style={styles.cvUpdateBadge}>
                    <CheckCircle2 size={14} color="#2F4F00" />
                  </View>
                  <Body style={styles.cvUpdateTitle}>
                    {upd.action === 'added' ? 'Added to Tracker' : 'Tracker Updated'}
                  </Body>
                </View>
                <Label style={styles.cvUpdateModePill}>
                  {upd.stage.toUpperCase()}
                </Label>
              </View>

              {subtitle ? (
                <Body style={styles.trackerRoleSubtitle} numberOfLines={2}>
                  {subtitle}
                </Body>
              ) : null}

              {upd.summaryItems.length > 0 ? (
                <View style={styles.cvUpdateSummaryWrap}>
                  {upd.summaryItems.map((item) => (
                    <Label key={item} style={styles.cvUpdateSummaryChip}>
                      {item}
                    </Label>
                  ))}
                </View>
              ) : null}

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
                        Platform.OS === 'web' && (state as { focused?: boolean }).focused
                          ? styles.webFocusRing
                          : null,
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
                        Platform.OS === 'web' && (state as { focused?: boolean }).focused
                          ? styles.webFocusRing
                          : null,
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

              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  router.push('/jobs' as any);
                }}
                style={(state) => [
                  styles.cvStudioLinkBtn,
                  state.pressed && styles.promptPillPressed,
                  Platform.OS === 'web' && (state as { focused?: boolean }).focused
                    ? styles.webFocusRing
                    : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Open Application Tracker"
              >
                <Label style={styles.cvStudioLinkText}>Open Tracker</Label>
                <ArrowUpRight size={14} color="#121212" />
              </Pressable>
            </View>
          );
        })}

        {/* Embedded Job Cards */}
        {!isUser && message.jobs && message.jobs.length > 0 ? (
          <View style={styles.attachmentContainer}>
            {message.jobs.map(job => (
              <InChatJobCard
                key={job.id}
                job={job}
                onViewDetail={onSelectJob}
              />
            ))}
          </View>
        ) : null}

        {/* Suggested Quick Prompt Chips Attached to Message */}
        {!isUser && message.suggestedPrompts && message.suggestedPrompts.length > 0 ? (
          <View style={styles.promptsContainer}>
            <Label style={styles.promptsHeader}>SUGGESTED NEXT STEPS</Label>
            <View style={styles.promptsList}>
              {message.suggestedPrompts.map(prompt => (
                <Pressable
                  key={prompt}
                  onPress={() => handlePromptPress(prompt)}
                  style={state => [
                    styles.promptPill,
                    state.pressed && styles.promptPillPressed,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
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
}

const styles = StyleSheet.create({
  rowContainer: {
    marginVertical: 4,
    paddingHorizontal: Layout.gutterMobile,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  rowUser: {
    justifyContent: 'flex-end',
  },
  rowAgent: {
    justifyContent: 'flex-start',
  },
  agentAvatarBox: {
    width: 26,
    height: 26,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  bubbleWrapper: {
    maxWidth: '85%',
  },
  bubbleWrapperUser: {
    alignItems: 'flex-end',
  },
  bubbleWrapperAgent: {
    alignItems: 'flex-start',
    flex: 1,
  },
  bubbleCard: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 13,
  },
  bubbleCardUser: {
    backgroundColor: '#121212',
    borderBottomRightRadius: 4,
  },
  bubbleCardAgent: {
    ...SurfacePresets.cardStatic,
    borderBottomLeftRadius: 4,
  },
  messageText: {
    fontSize: 13,
    lineHeight: 18,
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
  messageTextAgent: {
    color: '#121212',
  },
  timestampText: {
    fontSize: 9,
    marginTop: 3,
    alignSelf: 'flex-end',
  },
  timestampUser: {
    color: '#A0A398',
  },
  timestampAgent: {
    color: '#5A5D54',
  },
  attachmentContainer: {
    width: '100%',
    marginTop: 3,
  },
  promptsContainer: {
    width: '100%',
    marginTop: 6,
    gap: 4,
  },
  promptsHeader: {
    fontSize: 10,
    letterSpacing: 0.6,
    color: '#5A5D54',
    fontWeight: '700',
  },
  promptsList: {
    gap: 4,
  },
  promptPill: {
    ...ControlPresets.secondaryOutline,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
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
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 2,
  } as any,
  cvUpdateCard: {
    ...SurfacePresets.cardStatic,
    width: '100%',
    marginTop: 6,
    borderRadius: Radius.md,
    padding: 12,
    gap: 8,
  },
  cvUpdateTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cvUpdateTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  },
  cvUpdateTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#121212',
  },
  cvUpdateModePill: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: '#2F4F00',
    backgroundColor: '#EFFCD3',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  cvUpdateSummaryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  cvUpdateSummaryChip: {
    fontSize: 11,
    fontWeight: '600',
    color: '#343830',
    backgroundColor: '#F4F6F0',
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  cvStudioLinkBtn: {
    ...ControlPresets.secondaryOutline,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  cvStudioLinkText: {
    fontSize: 12,
    fontWeight: '700',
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
