import { Body, Heading, Label, Text } from "@/components/atoms/typography";
import { Colors, ControlPresets, Layout, Radius } from "@/constants/theme";
import { useDockClearance } from "@/components/organisms/floating-dock";
import { WorkspaceHeader } from "@/components/organisms/workspace-header";
import { useResponsive } from "@/hooks/use-responsive";
import { useAuth } from "@/modules/auth";
import { useCvDocuments, type CvDocument } from "@/modules/cv-studio";
import {
  PipelineCard,
  PipelineEmptyState,
  PipelineFilterModal,
  PipelineSortOption,
  PipelineStage,
  PipelineStageModal,
  PipelineStageTabs,
  PipelineWorkplaceFilter,
  type TrackerWorkspaceTab,
  usePipeline,
} from "@/modules/pipeline";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AlertCircle, SlidersHorizontal } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  StyleProp,
  ViewStyle,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const VALID_STAGES: ReadonlySet<string> = new Set([
  "all",
  "scouted",
  "shortlisted",
  "applied",
  "interviewing",
  "offered",
  "rejected",
]);

const VALID_TABS: ReadonlySet<string> = new Set(["cv", "progress", "spec"]);

const STAGE_LABELS: Record<string, string> = {
  all: "All Applications",
  shortlisted: "Shortlist",
  applied: "Applied",
  interviewing: "Interview",
  offered: "Offer",
  scouted: "Scouted",
  rejected: "Closed",
};

const SORT_OPTIONS: { id: PipelineSortOption; label: string }[] = [
  { id: "updated", label: "Recent" },
  { id: "score", label: "ATS Score" },
  { id: "interview", label: "Interview" },
];

const WORKPLACE_OPTIONS: { id: PipelineWorkplaceFilter; label: string }[] = [
  { id: "all", label: "All Types" },
  { id: "Remote", label: "Remote" },
  { id: "Hybrid", label: "Hybrid" },
  { id: "On-Site", label: "On-site" },
];

export default function JobsScreen() {
  const { isDesktop, isTablet, isTabletUp, gutter, contentWidth } = useResponsive();
  const isThreeCol = isDesktop && contentWidth >= 920;
  const isTwoCol = isTabletUp && !isThreeCol;
  const dockClearance = useDockClearance(undefined, 28);

  const {
    items,
    allItems,
    selectedStage,
    setSelectedStage,
    countsByStage,
    isLoading,
    error,
    getAll,
    updateStage,
    addNote,
    saveProgress,
    remove,
  } = usePipeline();

  const { isAuthenticated } = useAuth();
  const { documents: cvDocuments } = useCvDocuments(isAuthenticated);
  const tailoredCvByVacancyId = useMemo(() => {
    const map = new Map<string, CvDocument>();
    for (const doc of cvDocuments) {
      if (doc.kind === "tailored" && doc.targetVacancyId && !doc.isReadOnly) {
        map.set(doc.targetVacancyId, doc);
      }
    }
    return map;
  }, [cvDocuments]);

  const { stage: stageParam, itemId: itemIdParam, tab: tabParam } =
    useLocalSearchParams<{ stage?: string; itemId?: string; tab?: string }>();

  useEffect(() => {
    const normalized = Array.isArray(stageParam) ? stageParam[0] : stageParam;
    if (normalized && VALID_STAGES.has(normalized)) {
      setSelectedStage(normalized as PipelineStage | "all");
    }
  }, [setSelectedStage, stageParam]);

  const [managingItemId, setManagingItemId] = useState<string | null>(null);
  const [managingInitialTab, setManagingInitialTab] =
    useState<TrackerWorkspaceTab | undefined>(undefined);
  const normalizedItemId = Array.isArray(itemIdParam)
    ? itemIdParam[0]
    : itemIdParam;
  const normalizedTab = Array.isArray(tabParam) ? tabParam[0] : tabParam;
  const matchedDeepLink = normalizedItemId
    ? allItems.find((i) => i.id === normalizedItemId) ?? null
    : null;
  const routeItemKey = `${normalizedItemId ?? ""}:${normalizedTab ?? ""}:${matchedDeepLink?.id ?? ""}`;
  const [lastRouteItemKey, setLastRouteItemKey] = useState<string>("");
  if (routeItemKey !== lastRouteItemKey) {
    setLastRouteItemKey(routeItemKey);
    if (matchedDeepLink) {
      setManagingInitialTab(
        normalizedTab && VALID_TABS.has(normalizedTab)
          ? (normalizedTab as TrackerWorkspaceTab)
          : undefined,
      );
      setManagingItemId(matchedDeepLink.id);
    }
  }

  const deepLinkStageMismatch = Boolean(
    matchedDeepLink && selectedStage !== "all" && matchedDeepLink.stage !== selectedStage,
  );
  const syncedMismatchRef = useRef<string>("");
  useEffect(() => {
    if (!matchedDeepLink || !deepLinkStageMismatch) return;
    if (syncedMismatchRef.current === routeItemKey) return;
    syncedMismatchRef.current = routeItemKey;
    setSelectedStage("all");
  }, [deepLinkStageMismatch, matchedDeepLink, routeItemKey, setSelectedStage]);

  const managingItem = useMemo(
    () => (managingItemId ? allItems.find((i) => i.id === managingItemId) ?? null : null),
    [allItems, managingItemId],
  );
  const [filterVisible, setFilterVisible] = useState(false);
  const [sortBy, setSortBy] = useState<PipelineSortOption>("updated");
  const [workplaceFilter, setWorkplaceFilter] =
    useState<PipelineWorkplaceFilter>("all");
  const hasLoadedRef = useRef(false);
  useEffect(() => {
    if (allItems.length > 0) hasLoadedRef.current = true;
  }, [allItems.length]);

  useFocusEffect(
    useCallback(() => {
      getAll(undefined, { silent: hasLoadedRef.current }).catch(() => {});
    }, [getAll]),
  );

  const activeFilterCount =
    (sortBy !== "updated" ? 1 : 0) + (workplaceFilter !== "all" ? 1 : 0);

  const visibleItems = useMemo(() => {
    const filtered =
      workplaceFilter === "all"
        ? [...items]
        : items.filter((item) => item.job.workplaceType === workplaceFilter);

    filtered.sort((a, b) => {
      if (sortBy === "score") {
        return (b.atsScore ?? 0) - (a.atsScore ?? 0);
      }
      if (sortBy === "interview") {
        const aHas = a.nextInterviewDate ? 1 : 0;
        const bHas = b.nextInterviewDate ? 1 : 0;
        if (aHas !== bHas) return bHas - aHas;
      }
      return b.updatedAt - a.updatedAt;
    });

    return filtered;
  }, [items, sortBy, workplaceFilter]);

  const handleOpenFilter = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setFilterVisible(true);
  };

  const handleResetFilters = () => {
    setSortBy("updated");
    setWorkplaceFilter("all");
  };

  const desktopCardWidth =
    Platform.OS !== "web" && isThreeCol
      ? Math.floor((Math.min(contentWidth, Layout.maxWidthWorkspace) - 64 - 32) / 3)
      : undefined;
  const tabletCardWidth =
    Platform.OS !== "web" && isTwoCol
      ? Math.floor((contentWidth - 48 - 16) / 2)
      : undefined;

  const filterButton = !isDesktop ? (
    <Pressable
      onPress={handleOpenFilter}
      style={(state) => [
        styles.filterButton,
        isTablet && styles.filterButtonTablet,
        activeFilterCount > 0 && styles.filterButtonActive,
        state.pressed && styles.pressedFade,
        Platform.OS === "web" && (state as { focused?: boolean }).focused
          ? styles.webFocusRing
          : null,
        Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null,
      ]}
      accessibilityRole="button"
      accessibilityLabel={
        activeFilterCount > 0
          ? `Sort and filter applications, ${activeFilterCount} active`
          : "Sort and filter applications"
      }
    >
      <SlidersHorizontal size={16} color="#121212" strokeWidth={2.2} />
      <Text style={styles.filterButtonText}>Filter</Text>
      {activeFilterCount > 0 ? (
        <View style={styles.filterCountBadge}>
          <Text style={styles.filterCountText}>{activeFilterCount}</Text>
        </View>
      ) : null}
    </Pressable>
  ) : undefined;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: dockClearance + 24 }}
      >
        <View
          style={[
            styles.pageColumn,
            isTablet && styles.pageColumnTablet,
            isDesktop && styles.pageColumnDesktop,
            { paddingHorizontal: gutter },
          ]}
        >
          {/* Header Section */}
          <WorkspaceHeader
            eyebrow="APPLICATION TRACKER"
            title="Tracked Pipeline"
            subtitle={
              visibleItems.length === 1
                ? "1 tracked application in active view"
                : `${visibleItems.length} tracked applications in active view`
            }
            rightAccessory={filterButton}
          />

          {/* Stage Filter Pills */}
          <PipelineStageTabs
            selectedStage={selectedStage}
            onSelectStage={setSelectedStage}
            counts={countsByStage}
            compact={isTabletUp}
            contentContainerStyle={styles.flushStageTabs}
          />

          {/* Inline Desktop Sort & Workplace Toolbar */}
          {isDesktop ? (
            <View style={styles.desktopFiltersRow}>
              <View style={styles.desktopFilterGroup}>
                <Label style={styles.desktopFilterLabel}>SORT</Label>
                {SORT_OPTIONS.map((opt) => {
                  const selected = sortBy === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => setSortBy(opt.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={(state) => [
                        styles.desktopFilterPill,
                        selected
                          ? styles.desktopFilterPillActive
                          : (state as { hovered?: boolean }).hovered &&
                            styles.desktopFilterPillHovered,
                        state.pressed && styles.pressedFade,
                        process.env.EXPO_OS === "web" &&
                        (state as { focused?: boolean }).focused
                          ? styles.webFocusRing
                          : null,
                      ]}
                    >
                      <Text
                        style={[
                          styles.desktopFilterPillText,
                          selected && styles.desktopFilterPillTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.desktopFilterGroup}>
                <Label style={styles.desktopFilterLabel}>WORKPLACE</Label>
                {WORKPLACE_OPTIONS.map((opt) => {
                  const selected = workplaceFilter === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      onPress={() => setWorkplaceFilter(opt.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      style={(state) => [
                        styles.desktopFilterPill,
                        selected
                          ? styles.desktopFilterPillActive
                          : (state as { hovered?: boolean }).hovered &&
                            styles.desktopFilterPillHovered,
                        state.pressed && styles.pressedFade,
                        process.env.EXPO_OS === "web" &&
                        (state as { focused?: boolean }).focused
                          ? styles.webFocusRing
                          : null,
                      ]}
                    >
                      <Text
                        style={[
                          styles.desktopFilterPillText,
                          selected && styles.desktopFilterPillTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* List Header */}
          <View style={styles.listHeader}>
            <Heading style={styles.listTitle}>
              {selectedStage === "all"
                ? STAGE_LABELS.all
                : `${STAGE_LABELS[selectedStage]} Stage`}
            </Heading>

            <View style={styles.listMetaRight}>
              {activeFilterCount > 0 ? (
                <Pressable
                  onPress={handleResetFilters}
                  style={(state) => [
                    styles.resetChip,
                    state.pressed && styles.pressedFade,
                    Platform.OS === "web" &&
                    (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Reset active sort and workplace filter"
                >
                  <Text style={styles.resetChipText}>Reset filters</Text>
                </Pressable>
              ) : null}
              <Body style={styles.countText}>
                {visibleItems.length}{" "}
                {visibleItems.length === 1 ? "Role" : "Roles"}
              </Body>
            </View>
          </View>

          {/* Data View States: Loading, Error, List, Empty */}
          {isLoading && allItems.length === 0 ? (
            <View style={styles.stateBox} accessibilityLiveRegion="polite">
              <ActivityIndicator size="small" color="#121212" />
              <Body style={styles.stateBody}>
                Loading your tracked pipeline...
              </Body>
            </View>
          ) : error && allItems.length === 0 ? (
            <View style={styles.stateBox} accessibilityLiveRegion="polite">
              <AlertCircle size={22} color="#991B1B" />
              <Heading style={styles.stateTitle}>
                Unable to load tracker
              </Heading>
              <Body style={styles.stateBody}>{error}</Body>
              <Pressable
                onPress={() => getAll()}
                style={(state) => [
                  styles.retryBtn,
                  state.pressed && styles.pressedFade,
                  Platform.OS === "web" &&
                  (state as { focused?: boolean }).focused
                    ? styles.webFocusRing
                    : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Retry loading applications"
              >
                <Label style={styles.retryBtnText}>RETRY</Label>
              </Pressable>
            </View>
          ) : visibleItems.length > 0 ? (
            <View
              style={[
                styles.cardsGrid,
                isThreeCol
                  ? styles.cardsGridDesktop
                  : isTwoCol
                    ? styles.cardsGridTablet
                    : null,
              ]}
            >
              {visibleItems.map((item) => {
                const cardStyle: StyleProp<ViewStyle> = isThreeCol
                  ? [
                      styles.cardGridItemDesktop,
                      desktopCardWidth ? { width: desktopCardWidth } : null,
                    ]
                  : isTwoCol
                    ? [
                        styles.cardGridItemTablet,
                        tabletCardWidth ? { width: tabletCardWidth } : null,
                      ]
                    : styles.cardGridItemMobile;
                return (
                  <View key={item.id} style={cardStyle}>
                    <PipelineCard
                      item={item}
                      tailoredCv={tailoredCvByVacancyId.get(item.job.id) ?? null}
                      onOpenWorkspace={(i, tab) => {
                        setManagingInitialTab(tab);
                        setManagingItemId(i.id);
                      }}
                    />
                  </View>
                );
              })}
            </View>
          ) : (
            <PipelineEmptyState
              selectedStage={selectedStage}
              onSwitchStage={setSelectedStage}
              counts={countsByStage}
              hasSecondaryFilter={workplaceFilter !== "all"}
              onClearSecondaryFilters={handleResetFilters}
            />
          )}
        </View>
      </ScrollView>

      {/* Sort & Workplace Filter Sheet */}
      <PipelineFilterModal
        visible={filterVisible}
        sortBy={sortBy}
        workplaceFilter={workplaceFilter}
        onApply={(nextSort, nextWorkplace) => {
          setSortBy(nextSort);
          setWorkplaceFilter(nextWorkplace);
        }}
        onReset={handleResetFilters}
        onClose={() => setFilterVisible(false)}
      />

      {/* Unified Application Workspace Drawer / Sheet */}
      <PipelineStageModal
        item={managingItem}
        visible={Boolean(managingItem)}
        initialTab={managingInitialTab}
        onClose={() => {
          setManagingItemId(null);
          setManagingInitialTab(undefined);
        }}
        onUpdateStage={updateStage}
        onAddNote={addNote}
        onSaveProgress={saveProgress}
        onRemove={remove}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  pageColumn: {
    width: "100%",
    maxWidth: Layout.maxWidthContent,
    alignSelf: "center",
  },
  pageColumnTablet: {
    maxWidth: Layout.maxWidthWide,
  },
  pageColumnDesktop: {
    maxWidth: Layout.maxWidthWorkspace,
  },
  flushStageTabs: {
    paddingHorizontal: 0,
    paddingVertical: 8,
  },
  cardsGrid: {
    display: "flex",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
    paddingHorizontal: 0,
  },
  cardsGridTablet: {
    ...(Platform.OS === "web"
      ? ({
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gap: 16,
        } as any)
      : null),
  },
  cardsGridDesktop: {
    ...(Platform.OS === "web"
      ? ({
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: 16,
        } as any)
      : null),
  },
  cardGridItemMobile: {
    width: "100%",
  },
  cardGridItemTablet: {
    width: "100%",
    minWidth: 0,
    minHeight: 260,
  },
  cardGridItemDesktop: {
    width: "100%",
    minWidth: 0,
    minHeight: 260,
  },
  filterButton: {
    ...ControlPresets.secondaryOutline,
    flexShrink: 0,
    minHeight: 44,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  filterButtonTablet: {
    borderRadius: Radius.full,
    borderCurve: "continuous",
  },
  filterButtonActive: {
    borderColor: "#121212",
    backgroundColor: "#EFFCD3",
  },
  filterButtonText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#121212",
  },
  filterCountBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: "#121212",
    alignItems: "center",
    justifyContent: "center",
  },
  filterCountText: {
    fontSize: 10.5,
    fontWeight: "800",
    color: "#B8F23E",
  },
  desktopFiltersRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 12,
  },
  desktopFilterGroup: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  desktopFilterLabel: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.7,
    color: "#5A5D54",
    marginRight: 2,
  },
  desktopFilterPill: {
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderCurve: "continuous",
    backgroundColor: Colors.light.card,
    borderWidth: 1,
    borderColor: Colors.light.border,
    justifyContent: "center",
    ...(process.env.EXPO_OS === "web" ? ({ cursor: "pointer" } as any) : null),
  },
  desktopFilterPillHovered: {
    backgroundColor: Colors.light.tagBackground,
    borderColor: Colors.light.borderStrong,
  },
  desktopFilterPillActive: {
    backgroundColor: Colors.light.darkAnchor,
    borderColor: Colors.light.darkAnchor,
  },
  desktopFilterPillText: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.light.text,
  },
  desktopFilterPillTextActive: {
    color: Colors.light.primary,
    fontWeight: "700",
  },
  listHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 20,
    marginBottom: 10,
    gap: 8,
  },
  listTitle: {
    fontSize: 16,
    color: "#121212",
    fontWeight: "700",
  },
  listMetaRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  resetChip: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: "#EFF3E8",
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    justifyContent: "center",
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
  },
  resetChipText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#121212",
  },
  countText: {
    fontSize: 12,
    color: "#5A5D54",
    fontWeight: "600",
  },
  stateBox: {
    paddingHorizontal: 24,
    paddingVertical: 48,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  stateTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#121212",
    textAlign: "center",
  },
  stateBody: {
    fontSize: 13,
    lineHeight: 19,
    color: "#5A5D54",
    textAlign: "center",
    maxWidth: 300,
  },
  retryBtn: {
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: Radius.full,
    backgroundColor: "#121212",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
  },
  retryBtnText: {
    fontSize: 11.5,
    fontWeight: "700",
    letterSpacing: 0.6,
    color: "#FFFFFF",
  },
  pressedFade: {
    opacity: 0.8,
  },
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: "solid",
    outlineColor: "#121212",
    outlineOffset: 2,
  } as any,
});
