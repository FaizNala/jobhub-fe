import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  Check,
  ChevronDown,
  ExternalLink,
  Lock,
  Plus,
  RefreshCw,
  Star,
  X,
} from 'lucide-react-native';
import { AdaptiveModal } from '@/components/organisms/adaptive-modal';
import { Body, Heading, Label } from '@/components/atoms/typography';
import { Colors, Radius } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import type { CvDocument, CvDocumentKind } from '../cv.types';

export interface CvLibraryStripProps {
  documents: CvDocument[];
  activeKind: CvDocumentKind;
  selectedId: string | null;
  isMutating?: boolean;
  /** Desktop single-row switcher. */
  inline?: boolean;
  onChangeKind: (kind: CvDocumentKind) => void;
  onSelectDocument: (id: string) => void;
  onCreatePress: () => void;
  onSetPrimary?: (id: string) => void;
  onUpgradePress?: () => void;
  onRefreshTailored?: (doc: CvDocument) => void;
  onOpenInTracker?: (doc: CvDocument) => void;
}

function formatTailoredTarget(doc: CvDocument): string {
  if (doc.targetVacancyTitle) {
    return doc.targetCompany
      ? `${doc.targetVacancyTitle} @ ${doc.targetCompany}`
      : doc.targetVacancyTitle;
  }
  return doc.title || doc.targetRole || 'Tailored CV';
}

export function CvLibraryStrip({
  documents,
  activeKind,
  selectedId,
  isMutating = false,
  inline = false,
  onChangeKind,
  onSelectDocument,
  onCreatePress,
  onSetPrimary,
  onUpgradePress,
  onRefreshTailored,
  onOpenInTracker,
}: CvLibraryStripProps) {
  const { isDesktop } = useResponsive();
  const baseDocs = documents.filter((d) => d.kind === 'base');
  const tailoredDocs = documents.filter((d) => d.kind === 'tailored');
  const selectedDoc = documents.find((d) => d.id === selectedId) ?? null;

  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [modalKind, setModalKind] = useState<CvDocumentKind>(activeKind);

  const openPicker = () => {
    setModalKind(selectedDoc?.kind ?? activeKind);
    setIsPickerOpen(true);
  };

  const modalDocs = modalKind === 'base' ? baseDocs : tailoredDocs;

  const sourceDoc =
    selectedDoc?.kind === 'tailored' && selectedDoc.sourceCvId
      ? documents.find((d) => d.id === selectedDoc.sourceCvId) ?? null
      : null;
  const isTailoredStale = Boolean(
    selectedDoc?.kind === 'tailored' &&
      selectedDoc.targetVacancyId &&
      selectedDoc.isVacancyActive !== false &&
      sourceDoc &&
      (typeof selectedDoc.sourceCvVersion !== 'number' ||
        sourceDoc.version > selectedDoc.sourceCvVersion)
  );

  const canSetPrimary = Boolean(
    selectedDoc &&
      selectedDoc.kind === 'base' &&
      !selectedDoc.isPrimary &&
      !selectedDoc.isReadOnly &&
      onSetPrimary
  );

  const activeTitle = selectedDoc
    ? selectedDoc.title || selectedDoc.targetRole || 'Untitled CV'
    : 'Select CV';

  const activeKindLabel =
    selectedDoc?.kind === 'tailored' ? 'Tailored' : 'Role CV';

  const switcherButton = (
    <Pressable
      onPress={openPicker}
      style={(state) => [
        styles.selectorBtn,
        inline ? styles.selectorBtnDesktop : styles.selectorBtnMobile,
        Platform.OS === 'web' && (state as { hovered?: boolean }).hovered
          ? styles.controlHovered
          : null,
        state.pressed && styles.pressed,
        Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Switch CV. Active: ${activeTitle}${
        selectedDoc?.isPrimary ? ', primary CV' : selectedDoc?.isReadOnly ? ', read-only' : ''
      }`}
    >
      <View style={styles.selectorLeft}>
        {selectedDoc?.isPrimary ? (
          <Star size={13} color="#2F4F00" fill="#B8F23E" />
        ) : selectedDoc?.isReadOnly ? (
          <Lock size={13} color="#5A5D54" />
        ) : null}
        <Label numberOfLines={1} style={styles.selectorTitle}>
          {activeTitle}
        </Label>
        {!inline ? (
          <Label style={styles.selectorKindTag}>{activeKindLabel}</Label>
        ) : null}
      </View>
      <ChevronDown size={15} color="#5A5D54" strokeWidth={2.2} />
    </Pressable>
  );

  const kindTabsNode = (
    <View style={styles.kindTabs}>
      <Pressable
        onPress={() => onChangeKind('base')}
        style={(state) => [
          styles.kindTab,
          activeKind === 'base' && styles.kindTabActive,
          state.pressed && styles.pressed,
          Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
        ]}
        accessibilityRole="tab"
        accessibilityState={{ selected: activeKind === 'base' }}
      >
        <Label
          style={[
            styles.kindTabText,
            activeKind === 'base' && styles.kindTabTextActive,
          ]}
        >
          Role ({baseDocs.length})
        </Label>
      </Pressable>
      <Pressable
        onPress={() => onChangeKind('tailored')}
        style={(state) => [
          styles.kindTab,
          activeKind === 'tailored' && styles.kindTabActive,
          state.pressed && styles.pressed,
          Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
        ]}
        accessibilityRole="tab"
        accessibilityState={{ selected: activeKind === 'tailored' }}
      >
        <Label
          style={[
            styles.kindTabText,
            activeKind === 'tailored' && styles.kindTabTextActive,
          ]}
        >
          Tailored ({tailoredDocs.length})
        </Label>
      </Pressable>
    </View>
  );

  const newCvBtn = (
    <Pressable
      onPress={onCreatePress}
      style={(state) => [
        styles.newBtn,
        Platform.OS === 'web' && (state as { hovered?: boolean }).hovered
          ? styles.controlHovered
          : null,
        state.pressed && styles.pressed,
        Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
      ]}
      accessibilityRole="button"
      accessibilityLabel="Create or tailor CV"
    >
      <Plus size={14} color="#121212" strokeWidth={2.2} />
      <Label style={styles.newBtnText}>{inline ? 'New CV' : 'New'}</Label>
    </Pressable>
  );

  const showTailoredContextBar = selectedDoc?.kind === 'tailored';
  const showReadOnlyBaseNote =
    selectedDoc?.kind === 'base' && Boolean(selectedDoc.isReadOnly);

  return (
    <View style={styles.wrapper}>
      {inline ? (
        <View style={styles.inlineBar}>
          <View style={styles.inlineLeft}>
            {kindTabsNode}
            <View style={styles.inlineDivider} />
            {switcherButton}
          </View>
          <View style={styles.inlineRight}>
            {canSetPrimary && selectedDoc ? (
              <Pressable
                onPress={() => onSetPrimary?.(selectedDoc.id)}
                disabled={isMutating}
                style={(state) => [
                  styles.inlineAction,
                  isMutating && styles.disabled,
                  state.pressed && styles.pressed,
                  Platform.OS === 'web' && (state as { hovered?: boolean }).hovered
                    ? styles.controlHovered
                    : null,
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Set as primary CV"
              >
                <Label style={styles.inlineActionText}>Set Primary</Label>
              </Pressable>
            ) : null}
            {newCvBtn}
          </View>
        </View>
      ) : (
        <View style={styles.mobileBar}>
          {switcherButton}
          {newCvBtn}
        </View>
      )}

      {showTailoredContextBar && selectedDoc ? (
        <View style={styles.contextBar}>
          <View style={styles.contextTextCol}>
            <Body style={styles.contextLabel}>
              Tailored for{' '}
              <Body style={styles.contextTarget}>
                {formatTailoredTarget(selectedDoc)}
              </Body>
            </Body>
            {isTailoredStale ? (
              <Body style={styles.contextSubNote}>
                Base CV updated since this copy was tailored.
              </Body>
            ) : selectedDoc.isReadOnly ? (
              <Body style={styles.contextSubNote}>
                Read-only tailored copy under your current plan.
              </Body>
            ) : null}
          </View>

          <View style={styles.contextActions}>
            {isTailoredStale && onRefreshTailored ? (
              <Pressable
                onPress={() => onRefreshTailored(selectedDoc)}
                style={(state) => [
                  styles.contextActionBtn,
                  state.pressed && styles.pressed,
                  Platform.OS === 'web' && (state as { hovered?: boolean }).hovered
                    ? styles.controlHovered
                    : null,
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Refresh tailored CV from updated base CV"
              >
                <RefreshCw size={13} color="#121212" />
                <Label style={styles.contextActionText}>Refresh</Label>
              </Pressable>
            ) : null}

            {selectedDoc.isReadOnly && onUpgradePress ? (
              <Pressable
                onPress={onUpgradePress}
                style={(state) => [
                  styles.contextActionBtn,
                  state.pressed && styles.pressed,
                  Platform.OS === 'web' && (state as { hovered?: boolean }).hovered
                    ? styles.controlHovered
                    : null,
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Upgrade plan to edit read-only CV"
              >
                <Lock size={12} color="#121212" />
                <Label style={styles.contextActionText}>Upgrade</Label>
              </Pressable>
            ) : null}

            {onOpenInTracker ? (
              <Pressable
                onPress={() => onOpenInTracker(selectedDoc)}
                style={(state) => [
                  styles.contextActionBtn,
                  state.pressed && styles.pressed,
                  Platform.OS === 'web' && (state as { hovered?: boolean }).hovered
                    ? styles.controlHovered
                    : null,
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Open this role in Tracker"
              >
                <ExternalLink size={13} color="#121212" />
                <Label style={styles.contextActionText}>Open in Tracker</Label>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : showReadOnlyBaseNote && selectedDoc ? (
        <View style={styles.contextBar}>
          <Body style={styles.contextSubNote}>
            This Role CV is read-only under your current plan.
          </Body>
          {onUpgradePress ? (
            <Pressable
              onPress={onUpgradePress}
              style={(state) => [
                styles.contextActionBtn,
                state.pressed && styles.pressed,
                Platform.OS === 'web' && (state as { hovered?: boolean }).hovered
                  ? styles.controlHovered
                  : null,
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Upgrade plan to edit read-only CV"
            >
              <Lock size={12} color="#121212" />
              <Label style={styles.contextActionText}>Upgrade</Label>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <AdaptiveModal
        visible={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        maxWidth={480}
        accessibilityLabel="Close CV switcher"
        contentStyle={
          isDesktop ? styles.pickerSurfaceDesktop : styles.pickerSurfaceMobile
        }
      >
        <View style={styles.pickerContainer}>
          <View style={styles.pickerHeader}>
            <Heading style={styles.pickerTitle}>Switch CV</Heading>
            <Pressable
              onPress={() => setIsPickerOpen(false)}
              style={(state) => [
                styles.pickerCloseBtn,
                state.pressed && styles.pressed,
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Close CV switcher"
            >
              <X size={18} color="#121212" />
            </Pressable>
          </View>

          <View style={styles.pickerTabsWrap}>
            <View style={styles.pickerKindTabs}>
              <Pressable
                onPress={() => setModalKind('base')}
                style={(state) => [
                  styles.pickerKindTab,
                  modalKind === 'base' && styles.kindTabActive,
                  state.pressed && styles.pressed,
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected: modalKind === 'base' }}
              >
                <Label
                  style={[
                    styles.kindTabText,
                    modalKind === 'base' && styles.kindTabTextActive,
                  ]}
                >
                  Role ({baseDocs.length})
                </Label>
              </Pressable>
              <Pressable
                onPress={() => setModalKind('tailored')}
                style={(state) => [
                  styles.pickerKindTab,
                  modalKind === 'tailored' && styles.kindTabActive,
                  state.pressed && styles.pressed,
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected: modalKind === 'tailored' }}
              >
                <Label
                  style={[
                    styles.kindTabText,
                    modalKind === 'tailored' && styles.kindTabTextActive,
                  ]}
                >
                  Tailored ({tailoredDocs.length})
                </Label>
              </Pressable>
            </View>
          </View>

          <ScrollView
            style={styles.pickerScroll}
            contentContainerStyle={styles.pickerList}
          >
            {modalDocs.length === 0 ? (
              <View style={styles.pickerEmpty}>
                <Body style={styles.pickerEmptyText}>
                  {modalKind === 'tailored'
                    ? 'No tailored CVs yet. Tailor a Role CV from Tracker or New CV.'
                    : 'No role CVs yet.'}
                </Body>
              </View>
            ) : (
              modalDocs.map((doc) => {
                const isSelected = doc.id === selectedId;
                const rowTitle = doc.title || doc.targetRole || 'Untitled CV';
                const subtitle =
                  doc.kind === 'tailored'
                    ? formatTailoredTarget(doc)
                    : doc.targetRole || 'Master Role CV';
                const showSubtitle =
                  subtitle.trim().length > 0 &&
                  subtitle.trim().toLowerCase() !== rowTitle.trim().toLowerCase();
                const atsScore =
                  doc.kind === 'tailored'
                    ? doc.lastTailorReport?.atsAfterScore
                    : undefined;
                return (
                  <Pressable
                    key={doc.id}
                    onPress={() => {
                      onChangeKind(doc.kind);
                      onSelectDocument(doc.id);
                      setIsPickerOpen(false);
                    }}
                    style={(state) => [
                      styles.pickerRow,
                      isSelected && styles.pickerRowSelected,
                      !isSelected &&
                        Platform.OS === 'web' &&
                        (state as { hovered?: boolean }).hovered &&
                        styles.pickerRowHovered,
                      state.pressed && styles.pressed,
                      Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={
                      showSubtitle ? `${rowTitle}, ${subtitle}` : rowTitle
                    }
                  >
                    <View style={styles.pickerRowMain}>
                      <View style={styles.pickerRowTitleLine}>
                        <Label style={styles.pickerRowTitle}>
                          {rowTitle}
                        </Label>
                        {doc.isPrimary ? (
                          <View style={styles.primaryTag}>
                            <Star size={10} color="#2F4F00" fill="#B8F23E" />
                            <Label style={styles.primaryTagText}>Primary</Label>
                          </View>
                        ) : null}
                        {doc.isReadOnly ? (
                          <Lock size={12} color="#5A5D54" />
                        ) : null}
                      </View>
                      {showSubtitle ? (
                        <Body style={styles.pickerRowSub}>{subtitle}</Body>
                      ) : null}
                    </View>

                    <View style={styles.pickerRowRight}>
                      {typeof atsScore === 'number' ? (
                        <Label style={styles.atsTag}>{`ATS ${atsScore}%`}</Label>
                      ) : null}
                      {isSelected ? (
                        <Check size={16} color="#121212" strokeWidth={2.5} />
                      ) : null}
                    </View>
                  </Pressable>
                );
              })
            )}
          </ScrollView>

          {!inline && canSetPrimary && selectedDoc ? (
            <View style={styles.pickerFooter}>
              <Pressable
                onPress={() => {
                  setIsPickerOpen(false);
                  onSetPrimary?.(selectedDoc.id);
                }}
                disabled={isMutating}
                style={(state) => [
                  styles.pickerFooterBtn,
                  isMutating && styles.disabled,
                  state.pressed && styles.pressed,
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Set active CV as primary"
              >
                <Star size={14} color="#121212" />
                <Label style={styles.pickerFooterBtnText}>
                  Set &quot;{activeTitle}&quot; as Primary
                </Label>
              </Pressable>
            </View>
          ) : null}
        </View>
      </AdaptiveModal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 10,
  },
  inlineBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  inlineLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  inlineDivider: {
    width: 1,
    height: 22,
    backgroundColor: Colors.light.border,
  },
  inlineRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  mobileBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  kindTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#EAEFE2',
    borderRadius: Radius.full,
    padding: 3,
    flexShrink: 0,
    minHeight: 44,
  },
  kindTab: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: Radius.full,
    justifyContent: 'center',
  },
  kindTabActive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  kindTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#5A5D54',
  },
  kindTabTextActive: {
    color: '#121212',
    fontWeight: '700',
  },
  selectorBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 13,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
  },
  selectorBtnDesktop: {
    flexShrink: 1,
    minWidth: 220,
    maxWidth: 460,
  },
  selectorBtnMobile: {
    flex: 1,
    minWidth: 0,
  },
  selectorLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  selectorTitle: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#121212',
  },
  selectorKindTag: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#5A5D54',
    backgroundColor: '#F4F6F0',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.xs,
    flexShrink: 0,
  },
  newBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    flexShrink: 0,
  },
  newBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#121212',
  },
  inlineAction: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 13,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
  },
  inlineActionText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#121212',
  },
  contextBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    backgroundColor: '#F4F6F0',
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  contextTextCol: {
    flex: 1,
    minWidth: 180,
    gap: 2,
  },
  contextLabel: {
    fontSize: 12.5,
    color: '#4A4E45',
    lineHeight: 18,
  },
  contextTarget: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#121212',
  },
  contextSubNote: {
    fontSize: 12,
    color: '#5A5D54',
    lineHeight: 17,
  },
  contextActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  contextActionBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
  },
  contextActionText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#121212',
  },
  pickerSurfaceDesktop: {
    maxHeight: '80%',
  },
  pickerSurfaceMobile: {
    maxHeight: '82%',
  },
  pickerContainer: {
    backgroundColor: '#FFFFFF',
    minHeight: 260,
    maxHeight: 560,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.light.border,
  },
  pickerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#121212',
  },
  pickerCloseBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerTabsWrap: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  pickerKindTabs: {
    flexDirection: 'row',
    backgroundColor: '#EAEFE2',
    borderRadius: Radius.full,
    padding: 3,
    gap: 4,
  },
  pickerKindTab: {
    flex: 1,
    minHeight: 44,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerScroll: {
    flexGrow: 0,
  },
  pickerList: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    gap: 8,
  },
  pickerRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.light.border,
    backgroundColor: '#FFFFFF',
  },
  pickerRowHovered: {
    backgroundColor: '#F7F9F4',
  },
  pickerRowSelected: {
    backgroundColor: '#EFFCD3',
    borderColor: '#121212',
  },
  pickerRowMain: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  pickerRowTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  pickerRowTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#121212',
  },
  pickerRowSub: {
    fontSize: 12,
    color: '#5A5D54',
  },
  pickerRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  primaryTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E8F3D1',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.xs,
  },
  primaryTagText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#2F4F00',
  },
  atsTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2F4F00',
    backgroundColor: '#E8F3D1',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radius.xs,
    fontVariant: ['tabular-nums'],
  },
  pickerEmpty: {
    paddingVertical: 28,
    alignItems: 'center',
  },
  pickerEmptyText: {
    fontSize: 13,
    color: '#5A5D54',
    textAlign: 'center',
    maxWidth: 280,
  },
  pickerFooter: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.light.border,
  },
  pickerFooterBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
  },
  pickerFooterBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#121212',
  },
  controlHovered: {
    backgroundColor: '#F4F6F0',
    borderColor: '#121212',
  },
  disabled: {
    opacity: 0.55,
  },
  pressed: {
    opacity: 0.78,
  },
});
