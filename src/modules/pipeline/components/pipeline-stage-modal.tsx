import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  ScrollView,
  StyleSheet,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { router } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bot,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Mail,
  Trash2,
  X,
} from 'lucide-react-native';
import { PipelineEmailDraft, PipelineItem, PipelineStage } from '../pipeline.types';
import { copyEmailDraft, openDraftInGmail } from '../email-draft.actions';
import { hasEmailDraftContent } from '../email-draft.utils';
import { Heading, Body, Label, TextInput } from '@/components/atoms/typography';
import { Colors, ControlPresets, Radius } from '@/constants/theme';

interface PipelineStageModalProps {
  item: PipelineItem | null;
  visible: boolean;
  onClose: () => void;
  onUpdateStage: (id: string, stage: PipelineStage) => Promise<unknown> | void;
  onAddNote: (id: string, note: string) => Promise<unknown> | void;
  onSaveProgress?: (
    id: string,
    currentStage: PipelineStage,
    nextStage: PipelineStage,
    note?: string,
    emailDraft?: PipelineEmailDraft,
  ) => Promise<unknown> | void;
  onRemove?: (id: string) => Promise<unknown> | void;
}

const STAGES: { id: PipelineStage; label: string; desc: string }[] = [
  { id: 'scouted', label: 'Scouted', desc: 'Discovered by AI' },
  { id: 'shortlisted', label: 'Shortlist', desc: 'Saved for review' },
  { id: 'applied', label: 'Applied', desc: 'Application sent' },
  { id: 'interviewing', label: 'Interview', desc: 'Rounds in progress' },
  { id: 'offered', label: 'Offer', desc: 'Offer received' },
];

export function PipelineStageModal(props: PipelineStageModalProps) {
  if (!props.visible || !props.item) return null;
  const draftKey = `${props.item.emailDraft?.to ?? ''}|${props.item.emailDraft?.subject ?? ''}|${props.item.emailDraft?.body ?? ''}`;
  return (
    <PipelineStageModalBody
      key={`${props.item.id}-${props.item.stage}-${draftKey}`}
      {...props}
    />
  );
}

function PipelineStageModalBody({
  item,
  visible,
  onClose,
  onUpdateStage,
  onAddNote,
  onSaveProgress,
  onRemove,
}: PipelineStageModalProps) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [selectedStage, setSelectedStage] = useState<PipelineStage>(
    item?.stage ?? 'shortlisted'
  );
  const [noteText, setNoteText] = useState('');
  const [draftTo, setDraftTo] = useState(item?.emailDraft?.to ?? '');
  const [draftSubject, setDraftSubject] = useState(item?.emailDraft?.subject ?? '');
  const [draftBody, setDraftBody] = useState(item?.emailDraft?.body ?? '');
  const [isDraftExpanded, setIsDraftExpanded] = useState(() =>
    hasEmailDraftContent(item?.emailDraft)
  );
  const [copiedDraft, setCopiedDraft] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);

  useEffect(() => {
    if (!copiedDraft) return;
    const timer = setTimeout(() => setCopiedDraft(false), 1800);
    return () => clearTimeout(timer);
  }, [copiedDraft]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose, visible]);

  if (!item) return null;

  const currentDraftPayload: PipelineEmailDraft = {
    to: draftTo.trim(),
    subject: draftSubject.trim(),
    body: draftBody.trim(),
  };
  const draftDirty =
    (currentDraftPayload.to ?? '') !== (item.emailDraft?.to ?? '').trim() ||
    (currentDraftPayload.subject ?? '') !== (item.emailDraft?.subject ?? '').trim() ||
    (currentDraftPayload.body ?? '') !== (item.emailDraft?.body ?? '').trim();
  const hasDraft = hasEmailDraftContent(currentDraftPayload);

  const handleSave = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    try {
      const trimmedNote = noteText.trim();
      const draftUpdate = draftDirty ? currentDraftPayload : undefined;
      if (onSaveProgress) {
        await onSaveProgress(
          item.id,
          item.stage,
          selectedStage,
          trimmedNote || undefined,
          draftUpdate,
        );
      } else {
        if (selectedStage !== item.stage) {
          await onUpdateStage(item.id, selectedStage);
        }
        if (trimmedNote) {
          await onAddNote(item.id, trimmedNote);
        }
      }
    } finally {
      onClose();
    }
  };

  const handleAskHunter = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const contextLabel = `${item.job.title} @ ${item.job.company}`;
    onClose();
    router.push({
      pathname: '/agent' as any,
      params: {
        pipelineItemId: item.id,
        contextLabel,
      },
    });
  };

  const handleCopyDraft = async () => {
    if (!hasDraft) return;
    const ok = await copyEmailDraft(currentDraftPayload);
    if (ok) {
      Haptics.selectionAsync().catch(() => {});
      setCopiedDraft(true);
    }
  };

  const handleOpenGmail = async () => {
    if (!hasDraft) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const res = await openDraftInGmail(currentDraftPayload);
    if (res.copiedFullDraft) {
      setCopiedDraft(true);
    }
  };

  const handleRemove = () => {
    if (!confirmingRemove) {
      Haptics.selectionAsync().catch(() => {});
      setConfirmingRemove(true);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    if (onRemove) {
      onRemove(item.id);
    }
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType={reducedMotion ? 'fade' : 'slide'}
      onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close stage update modal"
        />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.sheetContainer}>
          <View
            style={[
              styles.sheetContent,
              { paddingBottom: Math.max(insets.bottom + 18, 28) },
            ]}>
            {/* Header */}
            <View style={styles.headerRow}>
              <View style={styles.headerTitleCol}>
                <Heading style={styles.roleTitle} numberOfLines={1}>
                  {item.job.title}
                </Heading>
                <Body style={styles.companyName}>{item.job.company}</Body>
              </View>

              <Pressable
                onPress={onClose}
                style={state => [
                  styles.closeButton,
                  state.pressed && styles.stagePillPressed,
                  Platform.OS === 'web' && (state as { focused?: boolean }).focused
                    ? styles.webFocusRing
                    : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Close stage update modal">
                <X size={18} color="#121212" />
              </Pressable>
            </View>

            {/* Stage & Notes Scrollable Body */}
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.bodyScroll}>
              <Pressable
                onPress={handleAskHunter}
                style={state => [
                  styles.askHunterButton,
                  state.pressed && styles.stagePillPressed,
                  Platform.OS === 'web' && (state as { focused?: boolean }).focused
                    ? styles.webFocusRing
                    : null,
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Ask Hunter AI about ${item.job.title} at ${item.job.company}`}>
                <Bot size={15} color="#121212" />
                <Label style={styles.askHunterText}>ASK HUNTER ABOUT THIS ROLE</Label>
              </Pressable>

              {/* Stage Selector Grid */}
              <View style={styles.stagesSection}>
                <Label style={styles.sectionLabel}>PROGRESSION STAGE</Label>
                <View style={styles.stageOptionsGrid}>
                  {STAGES.map(s => {
                    const isSelected = selectedStage === s.id;

                    return (
                      <Pressable
                        key={s.id}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setSelectedStage(s.id);
                        }}
                        style={state => [
                          styles.stagePill,
                          isSelected ? styles.stagePillActive : styles.stagePillInactive,
                          state.pressed && styles.stagePillPressed,
                          Platform.OS === 'web' && (state as { focused?: boolean }).focused
                            ? styles.webFocusRing
                            : null,
                          Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={`Select stage ${s.label}`}>
                        <View style={styles.stagePillLeft}>
                          {isSelected ? (
                            <Check size={14} color="#121212" strokeWidth={2.5} />
                          ) : null}
                          <Body
                            style={[
                              styles.stageLabelText,
                              isSelected && styles.stageLabelActive,
                            ]}>
                            {s.label}
                          </Body>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Note / Milestone Input */}
              <View style={styles.noteSection}>
                <Label style={styles.sectionLabel}>ADD NOTE OR INTERVIEW DATE (OPTIONAL)</Label>
                <TextInput
                  value={noteText}
                  onChangeText={setNoteText}
                  placeholder="e.g. Recruiter phone screen scheduled for Nov 28..."
                  placeholderTextColor="#5A5D54"
                  style={styles.noteInput}
                  accessibilityLabel="Application note input"
                />
              </View>

              {/* Collapsible Email Draft */}
              <View style={styles.draftContainer}>
                <Pressable
                  onPress={() => setIsDraftExpanded(prev => !prev)}
                  style={state => [
                    styles.draftHeaderBtn,
                    state.pressed && styles.stagePillPressed,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isDraftExpanded }}
                  accessibilityLabel="Toggle email draft">
                  <View style={styles.draftHeaderLeft}>
                    <Mail size={15} color="#121212" />
                    <Label style={styles.draftHeaderTitle}>EMAIL DRAFT</Label>
                    {hasDraft ? (
                      <Label style={styles.draftSavedBadge}>READY</Label>
                    ) : null}
                  </View>
                  {isDraftExpanded ? (
                    <ChevronUp size={16} color="#5A5D54" />
                  ) : (
                    <ChevronDown size={16} color="#5A5D54" />
                  )}
                </Pressable>

                {isDraftExpanded ? (
                  <View style={styles.draftBodyWrap}>
                    <TextInput
                      value={draftTo}
                      onChangeText={setDraftTo}
                      placeholder="To (optional, e.g. talent@company.com)"
                      placeholderTextColor="#5A5D54"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      style={styles.noteInput}
                      accessibilityLabel="Email draft recipient"
                    />
                    <TextInput
                      value={draftSubject}
                      onChangeText={setDraftSubject}
                      placeholder="Subject (e.g. Follow-up on Senior Engineer)"
                      placeholderTextColor="#5A5D54"
                      style={styles.noteInput}
                      accessibilityLabel="Email draft subject"
                    />
                    <TextInput
                      value={draftBody}
                      onChangeText={setDraftBody}
                      placeholder="Write or ask Hunter to draft your application or follow-up message..."
                      placeholderTextColor="#5A5D54"
                      multiline
                      style={styles.draftTextarea}
                      accessibilityLabel="Email draft body"
                    />
                    <View style={styles.draftActionsRow}>
                      <Pressable
                        onPress={handleOpenGmail}
                        disabled={!hasDraft}
                        style={state => [
                          styles.draftActionBtn,
                          styles.draftGmailBtn,
                          !hasDraft && styles.draftActionDisabled,
                          state.pressed && hasDraft && styles.stagePillPressed,
                          Platform.OS === 'web' && (state as { focused?: boolean }).focused
                            ? styles.webFocusRing
                            : null,
                        ]}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: !hasDraft }}
                        accessibilityLabel="Open email draft in Gmail">
                        <ExternalLink size={14} color={hasDraft ? '#121212' : '#9CA3AF'} />
                        <Label
                          style={[
                            styles.draftActionText,
                            !hasDraft && styles.draftActionTextDisabled,
                          ]}>
                          OPEN IN GMAIL
                        </Label>
                      </Pressable>

                      <Pressable
                        onPress={handleCopyDraft}
                        disabled={!hasDraft}
                        style={state => [
                          styles.draftActionBtn,
                          styles.draftCopyBtn,
                          !hasDraft && styles.draftActionDisabled,
                          state.pressed && hasDraft && styles.stagePillPressed,
                          Platform.OS === 'web' && (state as { focused?: boolean }).focused
                            ? styles.webFocusRing
                            : null,
                        ]}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: !hasDraft }}
                        accessibilityLabel="Copy email draft">
                        {copiedDraft ? (
                          <Check size={14} color="#2F4F00" />
                        ) : (
                          <Copy size={14} color={hasDraft ? '#121212' : '#9CA3AF'} />
                        )}
                        <Label
                          style={[
                            styles.draftActionText,
                            copiedDraft && styles.draftCopiedText,
                            !hasDraft && styles.draftActionTextDisabled,
                          ]}>
                          {copiedDraft ? 'COPIED' : 'COPY'}
                        </Label>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </View>
            </ScrollView>

            {/* Action Buttons */}
            <View style={styles.actionColumn}>
              <Pressable
                onPress={handleSave}
                style={state => [
                  styles.saveButton,
                  state.pressed && styles.saveButtonPressed,
                  Platform.OS === 'web' && (state as { focused?: boolean }).focused
                    ? styles.webFocusRing
                    : null,
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Save stage update">
                <Label style={styles.saveButtonText}>SAVE UPDATE</Label>
              </Pressable>

              {onRemove ? (
                <Pressable
                  onPress={handleRemove}
                  style={state => [
                    styles.removeButton,
                    confirmingRemove && styles.removeButtonConfirming,
                    state.pressed && styles.removeButtonPressed,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={
                    confirmingRemove
                      ? 'Confirm removal from application tracker'
                      : 'Remove role from application tracker'
                  }>
                  <Trash2 size={14} color="#991B1B" />
                  <Label style={styles.removeButtonText}>
                    {confirmingRemove ? 'TAP AGAIN TO REMOVE' : 'REMOVE FROM TRACKER'}
                  </Label>
                </Pressable>
              ) : null}
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(18, 18, 18, 0.5)',
  },
  sheetContainer: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '88%',
    alignSelf: 'center',
  },
  sheetContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    borderTopWidth: 1.5,
    borderTopColor: '#E2E6DC',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 28,
    gap: 14,
    maxHeight: '100%',
  },
  bodyScroll: {
    gap: 16,
    paddingBottom: 4,
  },
  askHunterButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: Radius.full,
    backgroundColor: '#EFF3E8',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    paddingHorizontal: 14,
  },
  askHunterText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#121212',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#EFF3E8',
  },
  headerTitleCol: {
    flex: 1,
    paddingRight: 12,
  },
  roleTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#121212',
  },
  companyName: {
    fontSize: 13,
    color: '#5A5D54',
    marginTop: 2,
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.light.border,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  stagesSection: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 10,
    letterSpacing: 0.8,
    color: '#5A5D54',
    fontWeight: '700',
  },
  stageOptionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  stagePill: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stagePillActive: {
    ...ControlPresets.selectableActiveLime,
  },
  stagePillInactive: {
    ...ControlPresets.selectableDefault,
  },
  stagePillPressed: {
    opacity: 0.85,
  },
  stagePillLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stageLabelText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5A5D54',
  },
  stageLabelActive: {
    color: '#121212',
    fontWeight: '800',
  },
  noteSection: {
    gap: 8,
  },
  noteInput: {
    minHeight: 44,
    backgroundColor: '#F8F9F5',
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.light.borderStrong,
    paddingHorizontal: 14,
    fontSize: 13,
    color: '#121212',
  },
  draftContainer: {
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    borderRadius: Radius.md,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  draftHeaderBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8F9F5',
  },
  draftHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  draftHeaderTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#121212',
  },
  draftSavedBadge: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: '#2F4F00',
    backgroundColor: '#EFFCD3',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.full,
  },
  draftBodyWrap: {
    padding: 12,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#EFF3E8',
  },
  draftTextarea: {
    minHeight: 96,
    maxHeight: 160,
    backgroundColor: '#F8F9F5',
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.light.borderStrong,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 13,
    color: '#121212',
    textAlignVertical: 'top',
  },
  draftActionsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 2,
  },
  draftActionBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  draftGmailBtn: {
    backgroundColor: '#B8F23E',
    borderColor: '#A3E024',
  },
  draftCopyBtn: {
    backgroundColor: '#FFFFFF',
  },
  draftActionDisabled: {
    backgroundColor: '#F4F6F0',
    borderColor: Colors.light.border,
  },
  draftActionText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: '#121212',
  },
  draftCopiedText: {
    color: '#2F4F00',
  },
  draftActionTextDisabled: {
    color: '#9CA3AF',
  },
  actionColumn: {
    gap: 8,
    paddingTop: 4,
  },
  saveButton: {
    minHeight: 46,
    backgroundColor: '#121212',
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonPressed: {
    opacity: 0.88,
  },
  saveButtonText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#FFFFFF',
  },
  removeButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'transparent',
    borderRadius: Radius.pill,
  },
  removeButtonPressed: {
    backgroundColor: '#FEE2E2',
  },
  removeButtonConfirming: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  removeButtonText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: '#991B1B',
  },
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 2,
  } as any,
});
