import { Body, Label, TextInput } from "@/components/atoms/typography";
import { Colors, Layout, Radius } from "@/constants/theme";
import * as Haptics from "expo-haptics";
import { ArrowUp, Bot, FileText, Paperclip, X } from "lucide-react-native";
import type { HunterAttachment, HunterFocusContext } from "../hunter.types";
import { useRef, useState } from "react";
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
  isHunting: boolean;
  suggestedPrompts?: string[];
  onSelectPrompt?: (prompt: string) => void;
  attachment?: HunterAttachment | null;
  onPickAttachment?: () => void;
  onClearAttachment?: () => void;
  attachmentError?: string | null;
  focusContext?: HunterFocusContext | null;
  onClearFocusContext?: () => void;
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
  isHunting,
  suggestedPrompts,
  onSelectPrompt,
  attachment,
  onPickAttachment,
  onClearAttachment,
  attachmentError,
  focusContext,
  onClearFocusContext,
}: HunterInputBarProps) {
  const [inputHeight, setInputHeight] = useState(MIN_HEIGHT);
  const isMultiline = inputHeight > MIN_HEIGHT + 4;
  const canSend = (value.trim().length > 0 || Boolean(attachment)) && !isHunting;
  const inputRef = useRef<any>(null);

  const handleSend = async () => {
    if (!canSend) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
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
    if (e?.nativeEvent?.key === "Enter" && !e?.nativeEvent?.shiftKey) {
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
                state.pressed && styles.quickPillPressed,
                Platform.OS === "web" &&
                (state as { focused?: boolean }).focused
                  ? styles.webFocusRing
                  : null,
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

      {focusContext ? (
        <View style={styles.attachmentChipRow}>
          <View style={styles.attachmentChip}>
            <View style={styles.attachmentIconBox}>
              <Bot size={14} color="#2F4F00" />
            </View>
            <View style={styles.attachmentMeta}>
              <Label style={styles.attachmentName} numberOfLines={1}>
                {focusContext.label}
              </Label>
              <Body style={styles.attachmentSize}>
                {focusContext.pipelineItemId ? "Tracked Role Context" : "Role Context"}
              </Body>
            </View>
            {onClearFocusContext ? (
              <Pressable
                onPress={onClearFocusContext}
                disabled={isHunting}
                style={(state) => [
                  styles.attachmentClearBtn,
                  state.pressed && !isHunting && styles.quickPillPressed,
                  Platform.OS === "web" &&
                  (state as { focused?: boolean }).focused
                    ? styles.webFocusRing
                    : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Clear context ${focusContext.label}`}
              >
                <X size={14} color="#5A5D54" />
              </Pressable>
            ) : null}
          </View>
        </View>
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
                Platform.OS === "web" &&
                (state as { focused?: boolean }).focused
                  ? styles.webFocusRing
                  : null,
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
            state.pressed && !isHunting && styles.attachButtonPressed,
            Platform.OS === "web" && (state as { focused?: boolean }).focused
              ? styles.webFocusRing
              : null,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Attach PDF resume"
          accessibilityState={{ disabled: isHunting }}
        >
          <Paperclip size={18} color={isHunting ? "#9CA3AF" : "#121212"} />
        </Pressable>

        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={(text) => {
            if (!text) setInputHeight(MIN_HEIGHT);
            onChangeText(text);
          }}
          onContentSizeChange={handleContentSizeChange}
          onKeyPress={handleKeyPress}
          placeholder={isHunting ? "Hunting..." : "Ask Hunter..."}
          placeholderTextColor="#5A5D54"
          multiline
          maxLength={2000}
          editable={!isHunting}
          style={[
            styles.textInput,
            { height: inputHeight },
            Platform.OS === "web" ? ({ outline: "none" } as any) : null,
          ]}
          accessibilityLabel="Message input for Career Agent"
        />

        <Pressable
          onPress={handleSend}
          disabled={!canSend && !isHunting}
          style={(state) => [
            styles.sendButton,
            canSend ? styles.sendButtonActive : styles.sendButtonDisabled,
            state.pressed && canSend && styles.sendButtonPressed,
            Platform.OS === "web" && (state as { focused?: boolean }).focused
              ? styles.webFocusRingBtn
              : null,
          ]}
          accessibilityRole="button"
          accessibilityState={{ busy: isHunting, disabled: !canSend }}
          accessibilityLabel="Send message to Hunter Agent"
        >
          {isHunting ? (
            <ActivityIndicator size="small" color="#121212" />
          ) : (
            <ArrowUp
              size={17}
              color={canSend ? "#121212" : "#9CA3AF"}
              strokeWidth={2.5}
            />
          )}
        </Pressable>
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
  quickPillPressed: {
    backgroundColor: "#EFF3E8",
    borderColor: "#2E6F00",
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
  attachmentChipRow: {
    flexDirection: "row",
    alignItems: "center",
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
    paddingLeft: 10,
    paddingRight: 2,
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
  attachmentMeta: {
    maxWidth: 210,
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
  sendButtonDisabled: {
    backgroundColor: "#EFF3E8",
  },
  sendButtonPressed: {
    opacity: 0.8,
  },
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: "solid",
    outlineColor: "#121212",
    outlineOffset: 2,
  } as any,
  webFocusRingBtn: {
    outlineWidth: 2,
    outlineStyle: "solid",
    outlineColor: "#B8F23E",
    outlineOffset: 2,
  } as any,
});
