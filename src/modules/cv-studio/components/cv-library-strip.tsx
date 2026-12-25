import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Lock, Plus, SlidersHorizontal, Star, Trash2 } from 'lucide-react-native';
import { Colors, Radius } from '@/constants/theme';
import { Body, Label } from '@/components/atoms/typography';
import type { CvDocument, CvDocumentKind } from '../cv.types';

export interface CvLibraryStripProps {
  documents: CvDocument[];
  activeKind: CvDocumentKind;
  selectedId: string | null;
  isMutating?: boolean;
  /** Desktop single-row switcher without redundant vertical chrome. */
  inline?: boolean;
  onChangeKind: (kind: CvDocumentKind) => void;
  onSelectDocument: (id: string) => void;
  onCreatePress: () => void;
  onSettingsPress?: (doc: CvDocument) => void;
  onSetPrimary?: (id: string) => void;
  onArchive?: (id: string) => void;
  onUpgradePress?: () => void;
  onRefreshTailored?: (doc: CvDocument) => void;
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
  onSettingsPress,
  onSetPrimary,
  onArchive,
  onUpgradePress,
  onRefreshTailored,
}: CvLibraryStripProps) {
  const baseDocs = documents.filter((d) => d.kind === 'base');
  const tailoredDocs = documents.filter((d) => d.kind === 'tailored');
  const visibleDocs = activeKind === 'base' ? baseDocs : tailoredDocs;
  const selectedDoc = documents.find((d) => d.id === selectedId) ?? null;

  const [confirmingArchiveId, setConfirmingArchiveId] = useState<string | null>(null);

  useEffect(() => {
    if (!confirmingArchiveId) return;
    const timer = setTimeout(() => setConfirmingArchiveId(null), 3500);
    return () => clearTimeout(timer);
  }, [confirmingArchiveId]);

  const isConfirmingThisDoc =
    selectedDoc !== null && confirmingArchiveId === selectedDoc.id;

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
  const showMetaNote =
    selectedDoc !== null &&
    (selectedDoc.kind === 'tailored'
      ? isTailoredStale || selectedDoc.isReadOnly
      : selectedDoc.isReadOnly || !selectedDoc.isPrimary);

  const kindTabsNode = (
    <View style={styles.kindTabs}>
      <Pressable
        onPress={() => {
          setConfirmingArchiveId(null);
          onChangeKind('base');
        }}
        style={(state) => [
          styles.kindTab,
          activeKind === 'base' && styles.kindTabActive,
          state.pressed && styles.pressed,
          Platform.OS === 'web' && (state as { focused?: boolean }).focused
            ? styles.focusRing
            : null,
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
        onPress={() => {
          setConfirmingArchiveId(null);
          onChangeKind('tailored');
        }}
        style={(state) => [
          styles.kindTab,
          activeKind === 'tailored' && styles.kindTabActive,
          state.pressed && styles.pressed,
          Platform.OS === 'web' && (state as { focused?: boolean }).focused
            ? styles.focusRing
            : null,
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

  const docPillsNode = (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={inline ? styles.pillsScrollInline : undefined}
      contentContainerStyle={styles.pillsRow}
    >
      {visibleDocs.length === 0 ? (
        <Body style={styles.emptyHint}>
          {activeKind === 'tailored'
            ? 'No tailored CVs yet.'
            : 'No role CVs yet.'}
        </Body>
      ) : (
        visibleDocs.map((doc, idx) => {
          const active = doc.id === selectedId;
          return (
            <Pressable
              key={`${doc.id || 'doc'}-${idx}`}
              onPress={() => {
                setConfirmingArchiveId(null);
                onSelectDocument(doc.id);
              }}
              style={(state) => [
                styles.docPill,
                active && styles.docPillActive,
                !active &&
                  Platform.OS === 'web' &&
                  (state as { hovered?: boolean }).hovered &&
                  styles.docPillHovered,
                state.pressed && styles.pressed,
                Platform.OS === 'web' && (state as { focused?: boolean }).focused
                  ? styles.focusRing
                  : null,
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${doc.title || doc.targetRole || 'Untitled CV'}${
                doc.isPrimary ? ', primary CV' : doc.isReadOnly ? ', read-only' : ''
              }`}
            >
              {doc.isPrimary ? (
                <Star
                  size={11}
                  color={active ? '#B8F23E' : '#5A5D54'}
                  fill={active ? '#B8F23E' : 'transparent'}
                />
              ) : doc.isReadOnly ? (
                <Lock size={11} color={active ? '#D1D5DB' : '#5A5D54'} />
              ) : null}
              <Label
                numberOfLines={1}
                style={[styles.docPillText, active && styles.docPillTextActive]}
              >
                {doc.title || doc.targetRole || 'Untitled CV'}
              </Label>
            </Pressable>
          );
        })
      )}
    </ScrollView>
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
        Platform.OS === 'web' && (state as { focused?: boolean }).focused
          ? styles.focusRing
          : null,
        Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
      ]}
      accessibilityRole="button"
      accessibilityLabel="Create or tailor CV"
    >
      <Plus size={13} color="#121212" strokeWidth={2.2} />
      <Label style={styles.newBtnText}>{inline ? 'New CV' : 'New'}</Label>
    </Pressable>
  );

  const actionControls = selectedDoc ? (
    <View style={styles.actionsRow}>
      {selectedDoc.kind === 'base' &&
      !selectedDoc.isPrimary &&
      !selectedDoc.isReadOnly &&
      onSetPrimary ? (
        <Pressable
          onPress={() => onSetPrimary(selectedDoc.id)}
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

      {!selectedDoc.isPrimary && onArchive ? (
        <Pressable
          onPress={() => {
            if (!isConfirmingThisDoc) {
              setConfirmingArchiveId(selectedDoc.id);
              return;
            }
            setConfirmingArchiveId(null);
            onArchive(selectedDoc.id);
          }}
          disabled={isMutating}
          style={(state) => [
            isConfirmingThisDoc ? styles.confirmArchivePill : styles.iconAction,
            isMutating && styles.disabled,
            state.pressed && styles.pressed,
            Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
          ]}
          accessibilityRole="button"
          accessibilityLabel={
            isConfirmingThisDoc ? 'Confirm archive CV' : 'Archive CV'
          }
        >
          <Trash2 size={14} color={isConfirmingThisDoc ? '#991B1B' : '#5A5D54'} />
          {isConfirmingThisDoc ? (
            <Label style={styles.confirmArchiveText}>Confirm?</Label>
          ) : null}
        </Pressable>
      ) : null}

      {!inline && !selectedDoc.isReadOnly && onSettingsPress ? (
        <Pressable
          onPress={() => onSettingsPress(selectedDoc)}
          disabled={isMutating}
          style={(state) => [
            styles.iconAction,
            isMutating && styles.disabled,
            state.pressed && styles.pressed,
            Platform.OS === 'web' && (state as { hovered?: boolean }).hovered
              ? styles.controlHovered
              : null,
            Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
          ]}
          accessibilityRole="button"
          accessibilityLabel="CV settings"
        >
          <SlidersHorizontal size={15} color="#121212" />
        </Pressable>
      ) : null}
    </View>
  ) : null;

  return (
    <View style={styles.wrapper}>
      {inline ? (
        <View style={styles.inlineBar}>
          {kindTabsNode}
          <View style={styles.inlineDivider} />
          {docPillsNode}
          <View style={styles.inlineRight}>
            {actionControls}
            {newCvBtn}
          </View>
        </View>
      ) : (
        <>
          <View style={styles.topRow}>
            {kindTabsNode}
            <View style={styles.mobileTopRight}>
              {actionControls}
              {newCvBtn}
            </View>
          </View>
          {docPillsNode}
        </>
      )}

      {showMetaNote && selectedDoc ? (
        <View style={styles.metaNoteRow}>
          <Body numberOfLines={1} style={styles.metaText}>
            {selectedDoc.kind === 'tailored'
              ? isTailoredStale
                ? 'Base CV updated since this copy was tailored.'
                : 'Read-only tailored copy.'
              : selectedDoc.targetRole ||
                (selectedDoc.includeInMatching
                  ? 'Active in matching'
                  : 'Not included in matching')}
          </Body>
          {isTailoredStale && onRefreshTailored ? (
            <Pressable
              onPress={() => onRefreshTailored(selectedDoc)}
              style={(state) => [
                styles.readonlyPill,
                state.pressed && styles.pressed,
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Base CV updated, refresh tailored CV"
            >
              <Label style={styles.readonlyPillText}>Base CV updated · Refresh</Label>
            </Pressable>
          ) : null}
          {selectedDoc.isReadOnly ? (
            <Pressable
              onPress={onUpgradePress}
              style={(state) => [
                styles.readonlyPill,
                state.pressed && styles.pressed,
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Read-only CV, upgrade to unlock"
            >
              <Lock size={10} color="#5A5D54" />
              <Label style={styles.readonlyPillText}>Read-only · Upgrade</Label>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
  },
  inlineBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  inlineDivider: {
    width: 1,
    height: 20,
    backgroundColor: Colors.light.border,
  },
  pillsScrollInline: {
    flex: 1,
    minWidth: 0,
  },
  inlineRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  mobileTopRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  kindTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#EAEFE2',
    borderRadius: Radius.full,
    padding: 3,
    flexShrink: 0,
  },
  kindTab: {
    minHeight: 32,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: Radius.full,
    justifyContent: 'center',
  },
  kindTabActive: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  kindTabText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#5A5D54',
  },
  kindTabTextActive: {
    color: '#121212',
    fontWeight: '700',
  },
  newBtn: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
  },
  newBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#121212',
  },
  pillsRow: {
    gap: 6,
    alignItems: 'center',
  },
  docPill: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 220,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
  },
  docPillHovered: {
    backgroundColor: '#F4F6F0',
  },
  docPillActive: {
    backgroundColor: '#121212',
    borderColor: '#121212',
  },
  docPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#343830',
  },
  docPillTextActive: {
    color: '#FFFFFF',
  },
  emptyHint: {
    fontSize: 12,
    color: '#6B7065',
    paddingVertical: 4,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  inlineAction: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    backgroundColor: '#FFFFFF',
  },
  inlineActionText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#121212',
  },
  iconAction: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.light.border,
    backgroundColor: '#FFFFFF',
  },
  confirmArchivePill: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  confirmArchiveText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#991B1B',
  },
  metaNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  metaText: {
    fontSize: 12,
    color: '#5A5D54',
    flexShrink: 1,
  },
  readonlyPill: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: '#EAEFE2',
  },
  readonlyPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#5A5D54',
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
  focusRing: {
    boxShadow: '0 0 0 2px rgba(18, 18, 18, 0.25)',
  } as any,
});
