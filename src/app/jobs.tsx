import { Body, Heading, Label, Text, TextInput } from "@/components/atoms/typography";
import { Colors, ControlPresets, Layout, Radius } from "@/constants/theme";
import { useDockClearance } from "@/components/organisms/floating-dock";
import { WorkspaceHeader } from "@/components/organisms/workspace-header";
import { useResponsive } from "@/hooks/use-responsive";
import { useAuth } from "@/modules/auth";
import { useCvDocuments, type CvDocument } from "@/modules/cv-studio";
import {
  filterAndSortPipelineItems,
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
import { AlertCircle, Search, SlidersHorizontal, X } from "lucide-react-native";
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

const SORT_OPTIONS: { id: PipelineSortOption; label: string }[] = [
  { id: "updated", label: "Recent" },
  { id: "score", label: "Match Score" },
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
  const [searchQuery, setSearchQuery] = useState("");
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

  const hasSearch = searchQuery.trim().length > 0;
  const hasSecondaryFilters = workplaceFilter !== "all" || hasSearch;
  const activeFilterCount =
    (sortBy !== "updated" ? 1 : 0) +
    (workplaceFilter !== "all" ? 1 : 0) +
    (hasSearch ? 1 : 0);

  const visibleItems = useMemo(
    () =>
      filterAndSortPipelineItems(items, {
        query: searchQuery,
        workplaceFilter,
        sortBy,
        tailoredCvByVacancyId,
      }),
    [items, searchQuery, sortBy, tailoredCvByVacancyId, workplaceFilter],
  );

  const handleOpenFilter = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setFilterVisible(true);
  };

  const handleResetFilters = () => {
    setSearchQuery("");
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

  const searchInputNode = (
    <View style={[styles.searchBox, isDesktop && styles.searchBoxDesktop]}>
      <Search size={16} color="#5A5D54" />
      <TextInput
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder="Search role, company, or city..."
        placeholderTextColor="#5A5D54"
        returnKeyType="search"
        style={styles.searchInput}
        accessibilityLabel="Search tracked applications"
      />
      {searchQuery.length > 0 ? (
        <Pressable
          onPress={() => setSearchQuery("")}
          accessibilityRole="button"
          accessibilityLabel="Clear tracker search"
          style={(state) => [
            styles.clearSearchBtn,
            state.pressed && styles.pressedFade,
          ]}
        >
          <X size={15} color="#5A5D54" />
        </Pressable>
      ) : null}
    </View>
  );

  const filterButton = !isDesktop ? (
    <Pressable
      onPress={handleOpenFilter}
      style={(state) => [
        styles.filterButton,
        isTablet && styles.filterButtonTablet,
        (sortBy !== "updated" || workplaceFilter !== "all") &&
          styles.filterButtonActive,
        state.pressed && styles.pressedFade,
        Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null,
      ]}
      accessibilityRole="button"
      accessibilityLabel="Sort and filter applications"
    >
      <SlidersHorizontal size={16} color="#121212" strokeWidth={2.2} />
      <Text style={styles.filterButtonText}>Filter</Text>
      {sortBy !== "updated" || workplaceFilter !== "all" ? (
        <View style={styles.filterCountBadge}>
          <Text style={styles.filterCountText}>
            {(sortBy !== "updated" ? 1 : 0) +
              (workplaceFilter !== "all" ? 1 : 0)}
          </Text>
        </View>
      ) : null}
    </Pressable>
  ) : undefined;

  const headerSubtitle = hasSecondaryFilters
    ? `${visibleItems.length} of ${items.length} matching roles`
    : `${allItems.length} tracked ${allItems.length === 1 ? "role" : "roles"}`;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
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
            title="Application Tracker"
            subtitle={headerSubtitle}
            rightAccessory={isDesktop ? searchInputNode : filterButton}
          />

          {/* Compact Search Bar on Mobile & Tablet */}
          {!isDesktop ? (
            <View style={styles.compactSearchRow}>{searchInputNode}</View>
          ) : null}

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
                <Label style={styles.desktopFilterLabel}>Sort</Label>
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
                <Label style={styles.desktopFilterLabel}>Workplace</Label>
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

          {/* Contextual Reset Bar only when sort/filter/search is active */}
          {activeFilterCount > 0 ? (
            <View style={styles.activeFiltersBar}>
              <Body style={styles.activeFiltersText}>
                {`Showing ${visibleItems.length} ${visibleItems.length === 1 ? "role" : "roles"}`}
              </Body>
              <Pressable
                onPress={handleResetFilters}
                style={(state) => [
                  styles.resetChip,
                  state.pressed && styles.pressedFade,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Reset active search, sort, and workplace filter"
              >
                <Text style={styles.resetChipText}>Reset filters</Text>
              </Pressable>
            </View>
          ) : null}

          {/* Data View States: Loading, Error, List, Empty */}
          <View style={styles.gridSpacer}>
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
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Retry loading applications"
                >
                  <Label style={styles.retryBtnText}>Retry</Label>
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
                hasSecondaryFilter={hasSecondaryFilters}
                onClearSecondaryFilters={handleResetFilters}
              />
            )}
          </View>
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
        onReset={() => {
          setSortBy("updated");
          setWorkplaceFilter("all");
        }}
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
  compactSearchRow: {
    paddingBottom: 6,
  },
  searchBox: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.full,
    paddingLeft: 14,
    paddingRight: 4,
  },
  searchBoxDesktop: {
    width: 300,
  },
  searchInput: {
    flex: 1,
    minHeight: 40,
    fontSize: 13.5,
    color: "#121212",
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as any) : null),
  },
  clearSearchBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    alignItems: "center",
    justifyContent: "center",
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
  },
  flushStageTabs: {
    paddingHorizontal: 0,
    paddingVertical: 8,
  },
  gridSpacer: {
    marginTop: 14,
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
          alignItems: "stretch",
        } as any)
      : null),
  },
  cardsGridDesktop: {
    ...(Platform.OS === "web"
      ? ({
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: 16,
          alignItems: "stretch",
        } as any)
      : null),
  },
  cardGridItemMobile: {
    width: "100%",
  },
  cardGridItemTablet: {
    width: "100%",
    minWidth: 0,
  },
  cardGridItemDesktop: {
    width: "100%",
    minWidth: 0,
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
    marginTop: 10,
  },
  desktopFilterGroup: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
  },
  desktopFilterLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#5A5D54",
    marginRight: 2,
  },
  desktopFilterPill: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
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
    fontSize: 12.5,
    fontWeight: "600",
    color: Colors.light.text,
  },
  desktopFilterPillTextActive: {
    color: Colors.light.primary,
    fontWeight: "700",
  },
  activeFiltersBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    gap: 10,
  },
  activeFiltersText: {
    fontSize: 12.5,
    color: "#5A5D54",
    fontWeight: "600",
  },
  resetChip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
    backgroundColor: "#EFF3E8",
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    justifyContent: "center",
    ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
  },
  resetChipText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#121212",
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
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.1,
    color: "#FFFFFF",
  },
  pressedFade: {
    opacity: 0.8,
  },
});
