import { Body, Label, TextInput } from "@/components/atoms/typography";
import { Colors, Layout, Radius } from "@/constants/theme";
import { useResponsive } from "@/hooks/use-responsive";
import * as Haptics from "expo-haptics";
import {
  AtSign,
  ArrowUp,
  Bookmark,
  Briefcase,
  FileText,
  Paperclip,
  Square,
  X,
} from "lucide-react-native";
import type {
  HunterAttachment,
  HunterFocusContext,
  HunterMentionOption,
} from "../hunter.types";
import {
  buildHunterMentionOptions,
  extractMentionQuery,
  stripMentionToken,
} from "../hunter.mapper";
import type { CvDocument } from "@/modules/cv-studio/cv.types";
import type { PipelineItem } from "@/modules/pipeline/pipeline.types";
import type { Job } from "@/modules/vacancies/vacancies.types";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInputContentSizeChangeEvent,
  View,
} from "react-native";

const LINE_HEIGHT = 18;
const MIN_HEIGHT = 44;
const MAX_HEIGHT = 176;

interface HunterInputBarProps {
  value: string;
  onChangeText: (text: string) => void;
  onSend: (text: string) => Promise<boolean> | boolean;
  onStop?: () => void;
  isHunting: boolean;
  suggestedPrompts?: string[];
  onSelectPrompt?: (prompt: string) => void;
  attachment?: HunterAttachment | null;
  onPickAttachment?: () => void;
  onClearAttachment?: () => void;
  attachmentError?: string | null;
  focusContext?: HunterFocusContext | null;
  onClearFocusContext?: () => void;
  onClearCvFocus?: () => void;
  onClearRoleFocus?: () => void;
  cvDocuments?: CvDocument[];
  pipelineItems?: PipelineItem[];
  jobs?: Job[];
  onSelectMention?: (option: HunterMentionOption) => void;
  onMentionQueryChange?: (query: string) => void;
  isSearchingMentions?: boolean;
}

function formatAttachmentSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return "PDF";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function HunterInputBar({
  value,
  onChangeText,
  onSend,
  onStop,
  isHunting,
  suggestedPrompts,
  onSelectPrompt,
  attachment,
  onPickAttachment,
  onClearAttachment,
  attachmentError,
  focusContext,
  onClearFocusContext,
  onClearCvFocus,
  onClearRoleFocus,
  cvDocuments = [],
  pipelineItems = [],
  jobs = [],
  onSelectMention,
  onMentionQueryChange,
  isSearchingMentions = false,
}: HunterInputBarProps) {
  const { isTabletUp } = useResponsive();
  const [inputHeight, setInputHeight] = useState(MIN_HEIGHT);
  const [isMentionManuallyOpen, setIsMentionManuallyOpen] = useState(false);
  const [highlightedMentionIdx, setHighlightedMentionIdx] = useState(0);
  const isMultiline = inputHeight > MIN_HEIGHT + 4;
  const canSend = (value.trim().length > 0 || Boolean(attachment)) && !isHunting;
  const inputRef = useRef<any>(null);

  const mentionMatch = useMemo(() => extractMentionQuery(value), [value]);
  const mentionOptions = useMemo(() => {
    const query = mentionMatch.active ? mentionMatch.query : "";
    return buildHunterMentionOptions(query, pipelineItems, jobs, cvDocuments);
  }, [cvDocuments, jobs, mentionMatch.active, mentionMatch.query, pipelineItems]);
  const isMentionOpen = !isHunting && (mentionMatch.active || isMentionManuallyOpen);
  const safeHighlightIdx =
    mentionOptions.length > 0
      ? Math.min(highlightedMentionIdx, mentionOptions.length - 1)
      : 0;

  useEffect(() => {
    onMentionQueryChange?.(isMentionOpen && mentionMatch.active ? mentionMatch.query : "");
  }, [isMentionOpen, mentionMatch.active, mentionMatch.query, onMentionQueryChange]);

  const handleSelectMentionOption = (option: HunterMentionOption) => {
    Haptics.selectionAsync().catch(() => {});
    if (mentionMatch.active) {
      onChangeText(stripMentionToken(value, mentionMatch.startIndex));
    }
    setIsMentionManuallyOpen(false);
    setHighlightedMentionIdx(0);
    onSelectMention?.(option);
    if (Platform.OS === "web") {
      requestAnimationFrame(() => inputRef.current?.focus?.());
    }
  };

  const handleSend = async () => {
    if (!canSend) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setIsMentionManuallyOpen(false);
    const textToSend = value;
    onChangeText("");
    setInputHeight(MIN_HEIGHT);
    const ok = await onSend(textToSend);
    if (ok === false) {
      onChangeText(textToSend);
    }
  };

  const handleContentSizeChange = (e: TextInputContentSizeChangeEvent) => {
    const h = e.nativeEvent.contentSize.height;
    setInputHeight(Math.min(Math.max(h, MIN_HEIGHT), MAX_HEIGHT));
  };

  const handleKeyPress = (e: any) => {
    if (Platform.OS !== "web") return;
    const key = e?.nativeEvent?.key;
    if (isMentionOpen) {
      if (key === "Escape") {
        e.preventDefault?.();
        setIsMentionManuallyOpen(false);
        return;
      }
      if (key === "ArrowDown" && mentionOptions.length > 0) {
        e.preventDefault?.();
        setHighlightedMentionIdx((prev) => (prev + 1) % mentionOptions.length);
        return;
      }
      if (key === "ArrowUp" && mentionOptions.length > 0) {
        e.preventDefault?.();
        setHighlightedMentionIdx(
          (prev) => (prev - 1 + mentionOptions.length) % mentionOptions.length
        );
        return;
      }
      if ((key === "Enter" || key === "Tab") && !e?.nativeEvent?.shiftKey && mentionOptions.length > 0) {
        e.preventDefault?.();
        handleSelectMentionOption(mentionOptions[safeHighlightIdx]);
        return;
      }
    }
    if (key === "Enter" && !e?.nativeEvent?.shiftKey) {
      e.preventDefault?.();
      handleSend();
    }
  };

  const handlePromptPress = (prompt: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (onSelectPrompt) {
      onSelectPrompt(prompt);
    } else {
      onChangeText(prompt);
    }
  };

  return (
    <View style={styles.outerContainer}>
      {!attachment && suggestedPrompts && suggestedPrompts.length > 0 && !isHunting ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.promptsScrollContent}
        >
            {suggestedPrompts.map((prompt) => (
            <Pressable
              key={prompt}
              onPress={() => handlePromptPress(prompt)}
              style={(state) => [
                styles.quickPill,
                isTabletUp && styles.quickPillWide,
                (state as { hovered?: boolean }).hovered && styles.quickPillHovered,
                state.pressed && styles.quickPillPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Select prompt: ${prompt}`}
            >
              <Body style={styles.quickPillText} numberOfLines={1}>
                {prompt}
              </Body>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {attachmentError ? (
        <Body style={styles.attachmentErrorText} accessibilityLiveRegion="polite">
          {attachmentError}
        </Body>
      ) : null}

      {isMentionOpen ? (
        <View style={styles.mentionPanel}>
          <View style={styles.mentionHeader}>
            <View style={styles.mentionHeaderLeft}>
              <Label style={styles.mentionHeaderTitle}>Attach CV or Role Context</Label>
              {isSearchingMentions ? (
                <ActivityIndicator size="small" color="#5A5D54" />
              ) : null}
            </View>
            <Pressable
              onPress={() => setIsMentionManuallyOpen(false)}
              hitSlop={6}
              style={styles.mentionCloseBtn}
              accessibilityRole="button"
              accessibilityLabel="Close mention picker"
            >
              <X size={13} color="#5A5D54" />
            </Pressable>
          </View>
          <ScrollView
            style={styles.mentionListScroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={true}
          >
            {mentionOptions.length === 0 ? (
              <Body style={styles.mentionEmptyText}>
                No matching CV section, tracked job, or opening.
              </Body>
            ) : (
              mentionOptions.map((option, idx) => {
                const isActive = idx === safeHighlightIdx;
                return (
                  <Pressable
                    key={option.id}
                    onPress={() => handleSelectMentionOption(option)}
                    style={(state) => [
                      styles.mentionRow,
                      isActive && styles.mentionRowActive,
                      (state as { hovered?: boolean }).hovered && styles.mentionRowActive,
                      state.pressed && styles.quickPillPressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Attach ${option.label}`}
                  >
                    <View style={styles.attachmentIconBox}>
                      {option.kind === "cv" ? (
                        <FileText size={13} color="#2F4F00" />
                      ) : option.kind === "pipeline" ? (
                        <Bookmark size={13} color="#2F4F00" />
                      ) : (
                        <Briefcase size={13} color="#2F4F00" />
                      )}
                    </View>
                    <View style={styles.mentionRowTextCol}>
                      <Label style={styles.mentionRowLabel} numberOfLines={1}>
                        {option.label}
                      </Label>
                      <Body style={styles.mentionRowSubtitle} numberOfLines={1}>
                        {option.subtitle}
                      </Body>
                    </View>
                    {option.badge ? (
                      <Label style={styles.mentionRowBadge}>{option.badge}</Label>
                    ) : null}
                  </Pressable>
                );
              })
            )}
          </ScrollView>
        </View>
      ) : null}

      {focusContext ? (
        focusContext.kind === "dual" && focusContext.cvDocumentId ? (
          <ScrollView
            horizontal={!isTabletUp}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.focusChipRow,
              !isTabletUp && styles.focusChipRowMobile,
            ]}
          >
            <View style={[styles.attachmentChip, !isTabletUp && styles.attachmentChipCompact]}>
              <View style={[styles.attachmentIconBox, !isTabletUp && styles.attachmentIconBoxCompact]}>
                <FileText size={13} color="#2F4F00" />
              </View>
              <View style={[styles.attachmentMeta, { maxWidth: isTabletUp ? 320 : 180 }]}>
                <Label style={styles.attachmentName} numberOfLines={1}>
                  {focusContext.cvLabel || "Selected CV"}
                </Label>
                <Body style={styles.attachmentSize} numberOfLines={1}>
                  CV Context
                </Body>
              </View>
              {(onClearCvFocus || onClearFocusContext) ? (
                <Pressable
                  onPress={onClearCvFocus || onClearFocusContext}
                  disabled={isHunting}
                  hitSlop={6}
                  style={(state) => [
                    !isTabletUp ? styles.attachmentClearBtnCompact : styles.attachmentClearBtn,
                    state.pressed && !isHunting && styles.quickPillPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Clear CV context ${focusContext.cvLabel || "Selected CV"}`}
                >
                  <X size={14} color="#5A5D54" />
                </Pressable>
              ) : null}
            </View>

            <View style={[styles.attachmentChip, !isTabletUp && styles.attachmentChipCompact]}>
              <View style={[styles.attachmentIconBox, !isTabletUp && styles.attachmentIconBoxCompact]}>
                {focusContext.pipelineItemId ? (
                  <Bookmark size={13} color="#2F4F00" />
                ) : (
                  <Briefcase size={13} color="#2F4F00" />
                )}
              </View>
              <View style={[styles.attachmentMeta, { maxWidth: isTabletUp ? 320 : 180 }]}>
                <Label style={styles.attachmentName} numberOfLines={1}>
                  {focusContext.roleLabel ||
                    (focusContext.label.includes(" · ")
                      ? focusContext.label.split(" · ").slice(1).join(" · ")
                      : focusContext.label)}
                </Label>
                <Body style={styles.attachmentSize} numberOfLines={1}>
                  {focusContext.pipelineItemId ? "Tracked Role" : "Role Context"}
                </Body>
              </View>
              {(onClearRoleFocus || onClearFocusContext) ? (
                <Pressable
                  onPress={onClearRoleFocus || onClearFocusContext}
                  disabled={isHunting}
                  hitSlop={6}
                  style={(state) => [
                    !isTabletUp ? styles.attachmentClearBtnCompact : styles.attachmentClearBtn,
                    state.pressed && !isHunting && styles.quickPillPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Clear role context"
                >
                  <X size={14} color="#5A5D54" />
                </Pressable>
              ) : null}
            </View>
          </ScrollView>
        ) : (
          <View style={styles.focusChipRow}>
            <View style={styles.attachmentChip}>
              <View style={styles.attachmentIconBox}>
                {focusContext.kind === "cv" ? (
                  <FileText size={14} color="#2F4F00" />
                ) : focusContext.kind === "pipeline" ? (
                  <Bookmark size={14} color="#2F4F00" />
                ) : (
                  <Briefcase size={14} color="#2F4F00" />
                )}
              </View>
              <View style={[styles.attachmentMeta, { maxWidth: isTabletUp ? 340 : 200 }]}>
                <Label style={styles.attachmentName} numberOfLines={1}>
                  {focusContext.label}
                </Label>
                <Body style={styles.attachmentSize} numberOfLines={1}>
                  {focusContext.subtitle ||
                    (focusContext.kind === "cv"
                      ? "CV Studio Context"
                      : focusContext.pipelineItemId
                        ? "Tracked Role Context"
                        : "Role Context")}
                </Body>
              </View>
              {onClearFocusContext ? (
                <Pressable
                  onPress={onClearFocusContext}
                  disabled={isHunting}
                  style={(state) => [
                    styles.attachmentClearBtn,
                    state.pressed && !isHunting && styles.quickPillPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Clear context ${focusContext.label}`}
                >
                  <X size={14} color="#5A5D54" />
                </Pressable>
              ) : null}
            </View>
          </View>
        )
      ) : null}

      {attachment ? (
        <View style={styles.attachmentChipRow}>
          <View style={styles.attachmentChip}>
            <View style={styles.attachmentIconBox}>
              <FileText size={14} color="#2F4F00" />
            </View>
            <View style={styles.attachmentMeta}>
              <Label style={styles.attachmentName} numberOfLines={1}>
                {attachment.name}
              </Label>
              <Body style={styles.attachmentSize}>
                {formatAttachmentSize(attachment.size)}
              </Body>
            </View>
            <Pressable
              onPress={onClearAttachment}
              disabled={isHunting}
              style={(state) => [
                styles.attachmentClearBtn,
                state.pressed && !isHunting && styles.quickPillPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Remove attached PDF ${attachment.name}`}
            >
              <X size={14} color="#5A5D54" />
            </Pressable>
          </View>
        </View>
      ) : null}

      <View
        style={[
          styles.inputCapsule,
          isMultiline && styles.inputCapsuleMultiline,
        ]}
      >
        <Pressable
          onPress={onPickAttachment}
          disabled={isHunting}
          style={(state) => [
            styles.attachButton,
            !isHunting && (state as { hovered?: boolean }).hovered && styles.attachButtonPressed,
            state.pressed && !isHunting && styles.attachButtonPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Attach PDF resume"
          accessibilityState={{ disabled: isHunting }}
        >
          <Paperclip size={18} color={isHunting ? "#9CA3AF" : "#121212"} />
        </Pressable>

        {onSelectMention ? (
          <Pressable
            onPress={() => {
              if (isHunting) return;
              Haptics.selectionAsync().catch(() => {});
              setHighlightedMentionIdx(0);
              setIsMentionManuallyOpen((prev) => !prev);
            }}
            disabled={isHunting}
            style={(state) => [
              styles.mentionTriggerBtn,
              isMentionOpen && styles.attachButtonPressed,
              !isHunting && (state as { hovered?: boolean }).hovered && styles.attachButtonPressed,
              state.pressed && !isHunting && styles.attachButtonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Mention CV or job"
            accessibilityState={{ expanded: isMentionOpen, disabled: isHunting }}
          >
            <AtSign size={17} color={isHunting ? "#9CA3AF" : "#121212"} />
          </Pressable>
        ) : null}

        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={(text) => {
            if (!text) setInputHeight(MIN_HEIGHT);
            onChangeText(text);
          }}
          onContentSizeChange={handleContentSizeChange}
          onKeyPress={handleKeyPress}
          placeholder="Ask Hunter..."
          placeholderTextColor="#5A5D54"
          multiline
          maxLength={12000}
          editable={true}
          style={[
            styles.textInput,
            { height: inputHeight },
            Platform.OS === "web" ? ({ outline: "none" } as any) : null,
          ]}
          accessibilityLabel="Message input for Career Agent"
        />

        {isHunting ? (
          <Pressable
            onPress={onStop}
            disabled={!onStop}
            style={(state) => [
              styles.sendButton,
              styles.sendButtonStop,
              state.pressed && Boolean(onStop) && styles.sendButtonPressed,
            ]}
            accessibilityRole="button"
            accessibilityState={{ busy: true, disabled: !onStop }}
            accessibilityLabel="Stop generating response"
          >
            <Square size={14} fill="#FFFFFF" color="#FFFFFF" />
          </Pressable>
        ) : (
          <Pressable
            onPress={handleSend}
            disabled={!canSend}
            style={(state) => [
              styles.sendButton,
              canSend ? styles.sendButtonActive : styles.sendButtonDisabled,
              state.pressed && canSend && styles.sendButtonPressed,
            ]}
            accessibilityRole="button"
            accessibilityState={{ busy: false, disabled: !canSend }}
            accessibilityLabel="Send message to Hunter Agent"
          >
            <ArrowUp
              size={17}
              color={canSend ? "#121212" : "#9CA3AF"}
              strokeWidth={2.5}
            />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    paddingHorizontal: Layout.gutterMobile,
    paddingTop: 6,
    paddingBottom: 8,
    backgroundColor: "transparent",
    gap: 8,
  },
  promptsScrollContent: {
    gap: 8,
    paddingBottom: 2,
  },
  quickPill: {
    minHeight: 44,
    maxWidth: 260,
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    paddingHorizontal: 14,
    paddingVertical: 10,
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
  },
  quickPillWide: {
    minHeight: 38,
    borderRadius: Radius.full,
    borderCurve: "continuous",
    paddingVertical: 7,
  },
  quickPillPressed: {
    backgroundColor: "#EFF3E8",
    borderColor: "#2E6F00",
  },
  quickPillHovered: {
    backgroundColor: Colors.light.background,
    borderColor: Colors.light.text,
  },
  quickPillText: {
    fontSize: 12,
    color: "#121212",
    fontWeight: "600",
  },
  inputCapsule: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
    backgroundColor: "#FFFFFF",
    borderRadius: Radius.full,
    borderCurve: "continuous",
    borderWidth: 1.5,
    borderColor: Colors.light.borderStrong,
    paddingLeft: 6,
    paddingRight: 4,
    paddingVertical: 4,
  },
  attachButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
  },
  attachButtonPressed: {
    backgroundColor: "#EAEFE2",
  },
  mentionTriggerBtn: {
    width: 38,
    height: 44,
    borderRadius: Radius.full,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
  },
  mentionPanel: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    borderRadius: Radius.md,
    borderCurve: "continuous",
    overflow: "hidden",
  },
  mentionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: "#F8FAF4",
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.border,
  },
  mentionHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  mentionHeaderTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: "#3E4239",
    letterSpacing: 0.3,
  },
  mentionCloseBtn: {
    padding: 4,
    borderRadius: Radius.xs,
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
  },
  mentionListScroll: {
    maxHeight: 220,
  },
  mentionEmptyText: {
    fontSize: 12,
    color: "#5A5D54",
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  mentionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F2F4EE",
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
  },
  mentionRowActive: {
    backgroundColor: "#F4F6F0",
  },
  mentionRowTextCol: {
    flex: 1,
    minWidth: 0,
  },
  mentionRowLabel: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#121212",
  },
  mentionRowSubtitle: {
    fontSize: 11,
    color: "#5A5D54",
  },
  mentionRowBadge: {
    fontSize: 9.5,
    fontWeight: "800",
    color: "#2F4F00",
    backgroundColor: "#EFFCD3",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radius.full,
  },
  attachmentChipRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  focusChipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  focusChipRowMobile: {
    flexWrap: "nowrap",
    paddingRight: 8,
  },
  attachmentChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    maxWidth: "100%",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    borderRadius: Radius.lg,
    borderCurve: "continuous",
    paddingLeft: 10,
    paddingRight: 2,
    paddingVertical: 2,
  },
  attachmentChipCompact: {
    minHeight: 38,
    paddingLeft: 8,
    paddingRight: 4,
    paddingVertical: 2,
  },
  attachmentIconBox: {
    width: 28,
    height: 28,
    borderRadius: Radius.full,
    backgroundColor: "#EFFCD3",
    borderWidth: 1,
    borderColor: "#B8F23E",
    alignItems: "center",
    justifyContent: "center",
  },
  attachmentIconBoxCompact: {
    width: 24,
    height: 24,
  },
  attachmentMeta: {
    flexShrink: 1,
    maxWidth: 280,
  },
  attachmentName: {
    fontSize: 12,
    fontWeight: "700",
    color: "#121212",
  },
  attachmentSize: {
    fontSize: 10.5,
    color: "#5A5D54",
  },
  attachmentClearBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    alignItems: "center",
    justifyContent: "center",
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
  },
  attachmentClearBtnCompact: {
    width: 30,
    height: 30,
    borderRadius: Radius.full,
    alignItems: "center",
    justifyContent: "center",
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
  },
  attachmentErrorText: {
    fontSize: 12,
    color: "#991B1B",
    paddingHorizontal: 4,
  },
  inputCapsuleMultiline: {
    borderRadius: Radius.xl,
    alignItems: "flex-end",
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    minHeight: MIN_HEIGHT,
    maxHeight: MAX_HEIGHT,
    fontSize: 14,
    lineHeight: LINE_HEIGHT,
    color: "#121212",
    paddingTop: 11,
    paddingBottom: 11,
    paddingHorizontal: 0,
    textAlignVertical: "top",
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
  },
  sendButtonActive: {
    backgroundColor: "#B8F23E",
  },
  sendButtonStop: {
    backgroundColor: "#121212",
  },
  sendButtonDisabled: {
    backgroundColor: "#EFF3E8",
  },
  sendButtonPressed: {
    opacity: 0.8,
  },
});
