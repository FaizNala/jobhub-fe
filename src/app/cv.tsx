import { Body, Heading, Label } from "@/components/atoms/typography";
import { useDockClearance } from "@/components/organisms/floating-dock";
import { WorkspaceHeader } from "@/components/organisms/workspace-header";
import { Colors, Layout, Radius } from "@/constants/theme";
import { useResponsive } from "@/hooks/use-responsive";
import {
  CreateCvModal,
  CvBuilderModal,
  CvDocumentPreview,
  CvHealthIndexCard,
  CvLibraryStrip,
  CvSettingsModal,
  HunterAuditModal,
  mergeProfileWithDocument,
  useArchiveCvDocument,
  useCandidateProfile,
  useCvAudits,
  useCvDocuments,
  useCvHealth,
  useSetPrimaryCv,
  useUpdateCvDocument,
  type CvDocument,
  type CvDocumentKind,
  type CvTemplateId,
} from "@/modules/cv-studio";
import { usePipeline } from "@/modules/pipeline";
import { exportResumePdf, shareResumePdf } from "@/modules/cv-studio/cv-pdf.service";
import { CvTemplatePicker } from "@/modules/cv-studio/components/cv-document-preview";
import { CvSectionIndex } from "@/modules/cv-studio/components/cv-section-index";
import type { TabKey } from "@/modules/cv-studio/components/cv-builder-modal";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  AlertCircle,
  Check,
  Eye,
  LayoutList,
  Lock,
  Pencil,
  Printer,
  Share2,
  SlidersHorizontal,
} from "lucide-react-native";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type ViewMode = "overview" | "preview";

export default function CvStudioScreen() {
  const { isDesktop, gutter, contentWidth } = useResponsive();
  const isSplitDesktop = isDesktop && contentWidth >= 820;
  const dockClearance = useDockClearance(undefined, 32);

  const { profile, isLoading, error, getProfile, updateProfile } =
    useCandidateProfile();
  const {
    documents,
    entitlements,
    activeBaseCount,
    isRefetching: isRefetchingDocuments,
  } = useCvDocuments(Boolean(profile));
  const updateCvDoc = useUpdateCvDocument();
  const setPrimaryCv = useSetPrimaryCv();
  const archiveCv = useArchiveCvDocument();
  const { allItems: pipelineItems } = usePipeline();

  const params = useLocalSearchParams<{
    cvId?: string | string[];
    view?: string | string[];
  }>();
  const requestedCvId = Array.isArray(params.cvId) ? params.cvId[0] : params.cvId;
  const requestedView = Array.isArray(params.view) ? params.view[0] : params.view;

  const [activeKind, setActiveKind] = useState<CvDocumentKind>("base");
  const [selectedCvId, setSelectedCvId] = useState<string | null>(null);
  const [isCreateModalVisible, setIsCreateModalVisible] = useState(false);
  const [tailorSeed, setTailorSeed] = useState<{
    sourceCvId?: string;
    vacancyId?: string;
    vacancyLabel?: string;
    auditId?: string;
  } | null>(null);
  const [isSettingsModalVisible, setIsSettingsModalVisible] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>(
    requestedView === "preview" ? "preview" : "overview"
  );
  const [lastRequestedView, setLastRequestedView] = useState<string | undefined>(
    requestedView
  );
  if (requestedView !== lastRequestedView) {
    setLastRequestedView(requestedView);
    if (requestedView === "preview") {
      setViewMode("preview");
    }
  }

  const matchedRequestedDoc = requestedCvId
    ? documents.find((d) => d.id === requestedCvId) ?? null
    : null;
  const routeDocKey = `${requestedCvId ?? ""}:${matchedRequestedDoc?.id ?? ""}`;
  const [lastRouteDocKey, setLastRouteDocKey] = useState<string>("");
  if (routeDocKey !== lastRouteDocKey) {
    setLastRouteDocKey(routeDocKey);
    if (matchedRequestedDoc) {
      setActiveKind(matchedRequestedDoc.kind);
      setSelectedCvId(matchedRequestedDoc.id);
    }
  }

  const waitingForRequestedDoc = Boolean(
    requestedCvId &&
      isRefetchingDocuments &&
      !documents.some((d) => d.id === requestedCvId)
  );
  const tailoredDocs = documents.filter((d) => d.kind === "tailored");
  const showEmptyTailored =
    Boolean(profile) && activeKind === "tailored" && tailoredDocs.length === 0;

  const selectedDocument =
    documents.find((d) => d.id === selectedCvId) ??
    documents.find((d) => d.kind === activeKind && d.isPrimary) ??
    documents.find((d) => d.kind === activeKind) ??
    documents.find((d) => d.isPrimary) ??
    documents[0] ??
    null;

  const activeProfileView = profile
    ? mergeProfileWithDocument(profile, selectedDocument)
    : null;
  const cvHealth = useCvHealth(activeProfileView);
  const { audits: scopedAudits } = useCvAudits(Boolean(profile), selectedDocument?.id);
  const latestScopedAudit =
    selectedDocument?.kind === "tailored" && selectedDocument.targetVacancyId
      ? scopedAudits.find((a) => a.vacancyId === selectedDocument.targetVacancyId) ?? null
      : scopedAudits.find((a) => !a.vacancyId) ?? null;
  const selectedTargetVacancyLabel = selectedDocument?.targetVacancyTitle
    ? selectedDocument.targetCompany
      ? `${selectedDocument.targetVacancyTitle} @ ${selectedDocument.targetCompany}`
      : selectedDocument.targetVacancyTitle
    : undefined;
  const latestAuditOutdated = Boolean(
    latestScopedAudit &&
      (latestScopedAudit.isStale ||
        (selectedDocument &&
          selectedDocument.version >
            Math.max(
              latestScopedAudit.cvVersion ?? 0,
              latestScopedAudit.appliedCvVersion ?? 0
            )))
  );

  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [editInitialStep, setEditInitialStep] = useState<TabKey>("identity");
  const [isHunterAuditVisible, setIsHunterAuditVisible] = useState(false);
  const [previewTemplateId, setPreviewTemplateId] = useState<CvTemplateId>(
    selectedDocument?.templateId ?? "classic_ats"
  );
  const docTemplateKey = `${selectedDocument?.id ?? ""}:${
    selectedDocument?.templateId ?? "classic_ats"
  }`;
  const [lastDocTemplateKey, setLastDocTemplateKey] = useState(docTemplateKey);
  const [exported, setExported] = useState(false);

  if (docTemplateKey !== lastDocTemplateKey) {
    setLastDocTemplateKey(docTemplateKey);
    setPreviewTemplateId(selectedDocument?.templateId ?? "classic_ats");
  }

  const isSelectedReadOnly = Boolean(selectedDocument?.isReadOnly);
  const isMutatingCv =
    updateCvDoc.isPending || setPrimaryCv.isPending || archiveCv.isPending;
  const isTemplateAllowed = entitlements.allowedTemplates.includes(previewTemplateId);

  const handleToggleViewMode = (mode: ViewMode) => {
    if (mode === viewMode) return;
    Haptics.selectionAsync().catch(() => {});
    setViewMode(mode);
  };

  const openEditorAtStep = (step: TabKey) => {
    if (isSelectedReadOnly) return;
    Haptics.selectionAsync().catch(() => {});
    setEditInitialStep(step);
    setIsEditModalVisible(true);
  };

  const handleSelectTemplate = async (templateId: CvTemplateId) => {
    const prevTemplateId = previewTemplateId;
    setPreviewTemplateId(templateId);
    if (
      !selectedDocument ||
      selectedDocument.isReadOnly ||
      !entitlements.allowedTemplates.includes(templateId)
    ) {
      return;
    }
    setActionError(null);
    try {
      await updateCvDoc.mutateAsync({
        id: selectedDocument.id,
        dto: { version: selectedDocument.version, templateId },
      });
    } catch (err: any) {
      setPreviewTemplateId(prevTemplateId);
      setActionError(err?.message || "Could not update CV template.");
    }
  };

  const handleToolbarExport = async () => {
    if (!profile) return;
    Haptics.selectionAsync().catch(() => {});
    if (!isTemplateAllowed) {
      router.push("/billing" as any);
      return;
    }
    setActionError(null);
    const success =
      Platform.OS === "web"
        ? await exportResumePdf(profile, selectedDocument, previewTemplateId)
        : await shareResumePdf(profile, selectedDocument, previewTemplateId);
    if (success) {
      setExported(true);
      setTimeout(() => setExported(false), 2400);
    } else {
      setActionError("Unable to export PDF on this device right now.");
    }
  };

  const handleSetPrimary = async (id: string) => {
    setActionError(null);
    try {
      await setPrimaryCv.mutateAsync(id);
      setSelectedCvId(id);
      setActiveKind("base");
    } catch (err: any) {
      setActionError(err?.message || "Could not change primary CV.");
    }
  };

  const handleArchiveCv = async (id: string) => {
    setActionError(null);
    try {
      await archiveCv.mutateAsync(id);
      if (selectedCvId === id) {
        const nextDoc = documents.find((d) => d.id !== id) ?? null;
        setSelectedCvId(nextDoc?.id ?? null);
        if (nextDoc) setActiveKind(nextDoc.kind);
      }
    } catch (err: any) {
      setActionError(err?.message || "Could not archive CV.");
    }
  };

  const handleOpenInTracker = (doc: CvDocument) => {
    Haptics.selectionAsync().catch(() => {});
    const matched = doc.targetVacancyId
      ? pipelineItems.find((item) => item.job.id === doc.targetVacancyId) ?? null
      : null;
    if (matched) {
      router.push(`/jobs?itemId=${encodeURIComponent(matched.id)}&tab=cv` as any);
      return;
    }
    router.push("/jobs" as any);
  };

  const desktopHeaderActions = profile ? (
    <View style={styles.toolbarActions}>
      {!isSelectedReadOnly && selectedDocument ? (
        <Pressable
          onPress={() => setIsSettingsModalVisible(true)}
          disabled={isMutatingCv}
          style={(state) => [
            styles.iconToolbarBtn,
            Platform.OS === "web" && (state as { hovered?: boolean }).hovered
              ? styles.controlHovered
              : null,
            state.pressed && styles.pressedFade,
            Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null,
          ]}
          accessibilityRole="button"
          accessibilityLabel="CV settings"
        >
          <SlidersHorizontal size={16} color="#121212" />
        </Pressable>
      ) : null}

      <Pressable
        onPress={handleToolbarExport}
        style={(state) => [
          styles.secondaryToolbarBtn,
          Platform.OS === "web" && (state as { hovered?: boolean }).hovered
            ? styles.controlHovered
            : null,
          state.pressed && styles.pressedFade,
          Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null,
        ]}
        accessibilityRole="button"
        accessibilityLabel={
          !isTemplateAllowed
            ? "Upgrade to Pro to export this template"
            : Platform.OS === "web"
            ? "Print or save CV as PDF"
            : "Share CV as PDF"
        }
      >
        {!isTemplateAllowed ? (
          <Lock size={14} color="#121212" />
        ) : exported ? (
          <Check size={14} color="#2E6F00" strokeWidth={2.6} />
        ) : Platform.OS === "web" ? (
          <Printer size={14} color="#121212" strokeWidth={2} />
        ) : (
          <Share2 size={14} color="#121212" strokeWidth={2} />
        )}
        <Label style={styles.secondaryToolbarText}>
          {!isTemplateAllowed
            ? "Pro Template"
            : exported
            ? "Ready"
            : Platform.OS === "web"
            ? "Print / PDF"
            : "Share PDF"}
        </Label>
      </Pressable>

      {!isSelectedReadOnly ? (
        <Pressable
          onPress={() => openEditorAtStep("identity")}
          style={(state) => [
            styles.primaryToolbarBtn,
            Platform.OS === "web" && (state as { hovered?: boolean }).hovered
              ? styles.primaryHovered
              : null,
            state.pressed && styles.pressedFade,
            Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Edit active CV"
        >
          <Pencil size={13} color="#FFFFFF" strokeWidth={2.2} />
          <Label style={styles.primaryToolbarText}>Edit CV</Label>
        </Pressable>
      ) : null}
    </View>
  ) : undefined;

  const mobileHeaderAction = profile ? (
    <View style={styles.toolbarActions}>
      {!isSelectedReadOnly && selectedDocument ? (
        <Pressable
          onPress={() => setIsSettingsModalVisible(true)}
          disabled={isMutatingCv}
          style={(state) => [
            styles.iconToolbarBtn,
            state.pressed && styles.pressedFade,
            Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null,
          ]}
          accessibilityRole="button"
          accessibilityLabel="CV settings"
        >
          <SlidersHorizontal size={16} color="#121212" />
        </Pressable>
      ) : null}
      {!isSelectedReadOnly ? (
        <Pressable
          onPress={() => openEditorAtStep("identity")}
          style={(state) => [
            styles.primaryToolbarBtn,
            styles.primaryToolbarBtnCompact,
            state.pressed && styles.pressedFade,
            Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Edit active CV"
        >
          <Pencil size={13} color="#FFFFFF" strokeWidth={2.2} />
          <Label style={styles.primaryToolbarText}>Edit CV</Label>
        </Pressable>
      ) : null}
    </View>
  ) : undefined;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <StatusBar style="dark" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: dockClearance }}
      >
        <View
          style={[
            styles.pageColumn,
            isSplitDesktop && styles.pageColumnDesktop,
            { paddingHorizontal: gutter },
          ]}
        >
          {/* Slim Top Header */}
          <View style={styles.header}>
            <WorkspaceHeader
              title="CV Studio"
              rightAccessory={
                isSplitDesktop ? desktopHeaderActions : mobileHeaderAction
              }
            />
          </View>

          {/* Compact Multi-CV Library Strip */}
          {profile && documents.length > 0 ? (
            <View style={styles.stripWrap}>
              <CvLibraryStrip
                documents={documents}
                activeKind={activeKind}
                selectedId={selectedDocument?.id ?? null}
                isMutating={isMutatingCv}
                inline={isSplitDesktop}
                onChangeKind={(kind) => {
                  setActionError(null);
                  setActiveKind(kind);
                  const preferred =
                    documents.find((d) => d.kind === kind && d.isPrimary) ??
                    documents.find((d) => d.kind === kind);
                  if (preferred) setSelectedCvId(preferred.id);
                }}
                onSelectDocument={(id) => {
                  setActionError(null);
                  setSelectedCvId(id);
                  const doc = documents.find((d) => d.id === id);
                  if (doc) setActiveKind(doc.kind);
                }}
                onCreatePress={() => setIsCreateModalVisible(true)}
                onSetPrimary={(id) => {
                  void handleSetPrimary(id);
                }}
                onUpgradePress={() => router.push("/billing" as any)}
                onOpenInTracker={handleOpenInTracker}
                onRefreshTailored={(doc) => {
                  if (!doc.targetVacancyId) return;
                  setTailorSeed({
                    sourceCvId: doc.sourceCvId,
                    vacancyId: doc.targetVacancyId,
                    vacancyLabel: doc.targetVacancyTitle
                      ? doc.targetCompany
                        ? `${doc.targetVacancyTitle} @ ${doc.targetCompany}`
                        : doc.targetVacancyTitle
                      : undefined,
                  });
                  setIsCreateModalVisible(true);
                }}
              />
            </View>
          ) : null}

          {/* Mobile / Tablet View Toggle */}
          {!isSplitDesktop && profile ? (
            <View style={styles.toggleRow}>
              <Pressable
                onPress={() => handleToggleViewMode("overview")}
                style={(state) => [
                  styles.togglePill,
                  viewMode === "overview" && styles.togglePillActive,
                  state.pressed && styles.pressedFade,
                  Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null,
                ]}
                accessibilityRole="tab"
                accessibilityLabel="CV Overview and Sections"
                accessibilityState={{ selected: viewMode === "overview" }}
              >
                <LayoutList
                  size={14}
                  color={viewMode === "overview" ? "#121212" : "#5A5D54"}
                />
                <Label
                  numberOfLines={1}
                  style={[
                    styles.toggleText,
                    viewMode === "overview" && styles.toggleTextActive,
                  ]}
                >
                  Overview
                </Label>
              </Pressable>

              <Pressable
                onPress={() => handleToggleViewMode("preview")}
                style={(state) => [
                  styles.togglePill,
                  viewMode === "preview" && styles.togglePillActive,
                  state.pressed && styles.pressedFade,
                  Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null,
                ]}
                accessibilityRole="tab"
                accessibilityLabel="ATS Preview and Export"
                accessibilityState={{ selected: viewMode === "preview" }}
              >
                <Eye
                  size={14}
                  color={viewMode === "preview" ? "#121212" : "#5A5D54"}
                />
                <Label
                  numberOfLines={1}
                  style={[
                    styles.toggleText,
                    viewMode === "preview" && styles.toggleTextActive,
                  ]}
                >
                  Preview
                </Label>
              </Pressable>
            </View>
          ) : null}

          {actionError ? (
            <View style={styles.errorBanner} accessibilityLiveRegion="polite">
              <Body style={styles.errorBannerText}>{actionError}</Body>
              <Pressable
                onPress={() => setActionError(null)}
                accessibilityRole="button"
                accessibilityLabel="Dismiss error"
              >
                <Label style={styles.errorDismissText}>Dismiss</Label>
              </Pressable>
            </View>
          ) : null}

          {waitingForRequestedDoc ? (
            <View style={styles.stateBox} accessibilityLiveRegion="polite">
              <ActivityIndicator size="small" color="#121212" />
              <Body style={styles.stateBody}>Opening your requested CV...</Body>
            </View>
          ) : null}

          {/* Main Workspace States */}
          {isLoading && !profile ? (
            <View style={styles.stateBox} accessibilityLiveRegion="polite">
              <ActivityIndicator size="small" color="#121212" />
              <Body style={styles.stateBody}>Loading your CV studio...</Body>
            </View>
          ) : error && !profile ? (
            <View style={styles.stateBox} accessibilityLiveRegion="polite">
              <AlertCircle size={22} color="#991B1B" />
              <Heading style={styles.stateTitle}>Unable to load CV studio</Heading>
              <Body style={styles.stateBody}>{error}</Body>
              <Pressable
                onPress={() => getProfile()}
                style={(state) => [
                  styles.primaryToolbarBtn,
                  state.pressed && styles.pressedFade,
                  Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Retry loading CV studio"
              >
                <Label style={styles.primaryToolbarText}>Retry</Label>
              </Pressable>
            </View>
          ) : !profile ? (
            <View style={styles.stateBox}>
              <Heading style={styles.stateTitle}>Start building your CV</Heading>
              <Body style={styles.stateBody}>
                Complete your profile setup to unlock CV Studio, AI Deep Audit, and tailoring.
              </Body>
              <Pressable
                onPress={() => router.push("/setup-profile" as any)}
                style={(state) => [
                  styles.primaryToolbarBtn,
                  state.pressed && styles.pressedFade,
                  Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Set up profile"
              >
                <Label style={styles.primaryToolbarText}>Set up profile</Label>
              </Pressable>
            </View>
          ) : showEmptyTailored ? (
            <View style={styles.stateBox}>
              <Heading style={styles.stateTitle}>No tailored CVs yet</Heading>
              <Body style={styles.stateBody}>
                Tailor one of your Role CVs to match a specific opening without altering your master resume.
              </Body>
              <Pressable
                onPress={() => {
                  setTailorSeed(null);
                  setIsCreateModalVisible(true);
                }}
                style={(state) => [
                  styles.primaryToolbarBtn,
                  state.pressed && styles.pressedFade,
                  Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Tailor CV for a vacancy"
              >
                <Label style={styles.primaryToolbarText}>Tailor for a Vacancy</Label>
              </Pressable>
            </View>
          ) : isSplitDesktop ? (
            <View style={styles.desktopGrid}>
              {/* Left Rail: Score Card + Template Picker + Section Index */}
              <View style={styles.leftRail}>
                <CvHealthIndexCard
                  metrics={cvHealth}
                  latestAuditScore={latestScopedAudit?.result.overallScore ?? null}
                  latestAuditMode={latestScopedAudit?.result.scoreMode}
                  latestAuditOutdated={latestAuditOutdated}
                  fallbackAtsScore={
                    selectedDocument?.kind === "tailored"
                      ? (selectedDocument.lastTailorReport?.atsAfterScore ?? null)
                      : null
                  }
                  onAuditPress={() => setIsHunterAuditVisible(true)}
                />
                <CvTemplatePicker
                  selectedId={previewTemplateId}
                  allowedTemplates={entitlements.allowedTemplates}
                  layout="grid"
                  onSelect={(id) => {
                    void handleSelectTemplate(id);
                  }}
                />
                {activeProfileView ? (
                  <CvSectionIndex
                    profile={activeProfileView}
                    isReadOnly={isSelectedReadOnly}
                    onSelectSection={openEditorAtStep}
                  />
                ) : null}
              </View>

              {/* Right Stage: Single Full A4 ATS Preview */}
              <View style={styles.previewStage}>
                <View style={styles.previewPaperWrap}>
                  <CvDocumentPreview
                    profile={activeProfileView ?? profile}
                    document={selectedDocument}
                    allowedTemplates={entitlements.allowedTemplates}
                    templateIdOverride={previewTemplateId}
                    hideToolbar
                    hideTemplateStrip
                    onSelectTemplate={(id) => {
                      void handleSelectTemplate(id);
                    }}
                    onUpgradePress={() => router.push("/billing" as any)}
                    embedded
                  />
                </View>
              </View>
            </View>
          ) : viewMode === "overview" ? (
            <View style={styles.mobileStack}>
              <CvHealthIndexCard
                metrics={cvHealth}
                latestAuditScore={latestScopedAudit?.result.overallScore ?? null}
                latestAuditMode={latestScopedAudit?.result.scoreMode}
                latestAuditOutdated={latestAuditOutdated}
                fallbackAtsScore={
                  selectedDocument?.kind === "tailored"
                    ? (selectedDocument.lastTailorReport?.atsAfterScore ?? null)
                    : null
                }
                onAuditPress={() => setIsHunterAuditVisible(true)}
              />
              {activeProfileView ? (
                <CvSectionIndex
                  profile={activeProfileView}
                  isReadOnly={isSelectedReadOnly}
                  onSelectSection={openEditorAtStep}
                />
              ) : null}
            </View>
          ) : (
            <View style={styles.mobilePreviewWrap}>
              <CvDocumentPreview
                profile={activeProfileView ?? profile}
                document={selectedDocument}
                allowedTemplates={entitlements.allowedTemplates}
                templateIdOverride={previewTemplateId}
                onSelectTemplate={(id) => {
                  void handleSelectTemplate(id);
                }}
                onUpgradePress={() => router.push("/billing" as any)}
              />
            </View>
          )}
        </View>
      </ScrollView>

      <HunterAuditModal
        visible={isHunterAuditVisible}
        metrics={cvHealth}
        currentProfile={activeProfileView ?? profile}
        cvDocumentId={selectedDocument?.id}
        cvLabel={selectedDocument?.title || selectedDocument?.targetRole}
        cvVersion={selectedDocument?.version}
        cvKind={selectedDocument?.kind}
        targetVacancyId={selectedDocument?.targetVacancyId}
        targetVacancyLabel={selectedTargetVacancyLabel}
        isReadOnly={isSelectedReadOnly}
        onOpenEditor={(step) => {
          setIsHunterAuditVisible(false);
          openEditorAtStep(step);
        }}
        onClose={() => setIsHunterAuditVisible(false)}
      />

      <CvBuilderModal
        visible={isEditModalVisible}
        profile={activeProfileView ?? profile}
        documentId={selectedDocument?.id}
        initialStep={editInitialStep}
        isPrimary={selectedDocument?.isPrimary ?? true}
        isTailored={selectedDocument?.kind === "tailored"}
        onClose={() => setIsEditModalVisible(false)}
        onSave={async (dto) => {
          if (selectedDocument && !selectedDocument.isReadOnly) {
            await updateCvDoc.mutateAsync({
              id: selectedDocument.id,
              dto: {
                version: selectedDocument.version,
                headline: dto.headline,
                summary: dto.summary,
                skills: dto.skills,
                hardSkills: dto.hardSkills,
                softSkills: dto.softSkills,
                experiences: dto.experiences,
                projects: dto.projects,
                organizations: dto.organizations,
                education: dto.education,
                certifications: dto.certifications,
              },
            });
            if (selectedDocument.isPrimary && profile && activeProfileView) {
              const hideGitHub =
                selectedDocument.contactOverride?.showGitHub === false;
              const hidePortfolio =
                selectedDocument.contactOverride?.showPortfolio === false;
              const nextContact = dto.contact
                ? {
                    ...dto.contact,
                    github: hideGitHub
                      ? profile.contact?.github
                      : dto.contact.github,
                    portfolio: hidePortfolio
                      ? profile.contact?.portfolio
                      : dto.contact.portfolio,
                  }
                : undefined;
              const identityChanged =
                (dto.fullName ?? "") !== activeProfileView.fullName ||
                (dto.location ?? "") !== activeProfileView.location ||
                (dto.contact?.email ?? "") !==
                  (activeProfileView.contact?.email ?? "") ||
                (dto.contact?.phone ?? "") !==
                  (activeProfileView.contact?.phone ?? "") ||
                (dto.contact?.linkedin ?? "") !==
                  (activeProfileView.contact?.linkedin ?? "") ||
                (!hideGitHub &&
                  (dto.contact?.github ?? "") !==
                    (activeProfileView.contact?.github ?? "")) ||
                (!hidePortfolio &&
                  (dto.contact?.portfolio ?? "") !==
                    (activeProfileView.contact?.portfolio ?? ""));
              if (identityChanged) {
                await updateProfile({
                  fullName: dto.fullName,
                  location: dto.location,
                  contact: nextContact,
                  preferences: dto.preferences,
                });
              }
            }
            return;
          }
          await updateProfile(dto);
        }}
      />

      <CvSettingsModal
        visible={isSettingsModalVisible}
        document={selectedDocument}
        entitlements={entitlements}
        onClose={() => setIsSettingsModalVisible(false)}
        onArchive={handleArchiveCv}
      />

      <CreateCvModal
        visible={isCreateModalVisible}
        baseCvs={documents.filter((d) => d.kind === "base" && !d.isReadOnly)}
        entitlements={entitlements}
        activeBaseCount={activeBaseCount}
        initialMode={
          tailorSeed ? "tailor" : activeKind === "tailored" ? "tailor" : "base"
        }
        initialSourceCvId={tailorSeed?.sourceCvId}
        initialVacancyId={tailorSeed?.vacancyId}
        initialVacancyLabel={tailorSeed?.vacancyLabel}
        initialAuditId={tailorSeed?.auditId}
        onClose={() => {
          setIsCreateModalVisible(false);
          setTailorSeed(null);
        }}
        onCreated={(doc) => {
          setActiveKind(doc.kind);
          setSelectedCvId(doc.id);
          setTailorSeed(null);
        }}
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
    gap: 14,
  },
  pageColumnDesktop: {
    maxWidth: Layout.maxWidthWorkspace,
    gap: 16,
  },
  header: {
    paddingTop: 4,
  },
  stripWrap: {
    width: "100%",
  },
  toolbarActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  iconToolbarBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryToolbarBtn: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    borderCurve: "continuous",
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
  },
  secondaryToolbarText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#121212",
  },
  primaryToolbarBtn: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 16,
    borderRadius: Radius.full,
    backgroundColor: "#121212",
  },
  primaryToolbarBtnCompact: {
    minHeight: 44,
    paddingHorizontal: 14,
  },
  primaryToolbarText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  primaryHovered: {
    opacity: 0.9,
  },
  controlHovered: {
    backgroundColor: "#F4F6F0",
    borderColor: "#121212",
  },
  toggleRow: {
    flexDirection: "row",
    backgroundColor: "#EAEFE2",
    borderRadius: Radius.full,
    padding: 4,
    gap: 4,
  },
  togglePill: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: Radius.full,
  },
  togglePillActive: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: Colors.light.border,
  },
  toggleText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#5A5D54",
  },
  toggleTextActive: {
    color: "#121212",
    fontWeight: "700",
  },
  desktopGrid: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 24,
    marginTop: 4,
  },
  leftRail: {
    width: 332,
    flexShrink: 0,
    gap: 14,
    ...(process.env.EXPO_OS === "web"
      ? ({ position: "sticky", top: 20 } as any)
      : null),
  },
  previewStage: {
    flex: 1,
    minWidth: 0,
    backgroundColor: "#EFF2EB",
    borderRadius: Radius.xl,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: Colors.light.border,
    padding: 28,
    alignItems: "center",
  },
  previewPaperWrap: {
    width: "100%",
    maxWidth: 794,
  },
  mobileStack: {
    gap: 14,
  },
  mobilePreviewWrap: {
    width: "100%",
  },
  errorBanner: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.md,
    backgroundColor: "#FEE2E2",
    borderWidth: 1,
    borderColor: "#FCA5A5",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12.5,
    color: "#991B1B",
  },
  errorDismissText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#991B1B",
  },
  stateBox: {
    paddingHorizontal: 24,
    paddingVertical: 64,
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
    maxWidth: 320,
  },
  pressedFade: {
    opacity: 0.82,
  },
});
