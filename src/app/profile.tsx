import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  AlertCircle,
  Banknote,
  Bot,
  Briefcase,
  FileText,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react-native';
import { Colors, ControlPresets, Layout, Radius, SurfacePresets } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { useDockClearance } from '@/components/organisms/floating-dock';
import { WorkspaceHeader } from '@/components/organisms/workspace-header';
import { Body, Display, Heading, Label, Text } from '@/components/atoms/typography';
import { CandidateAvatar } from '@/components/atoms/candidate-avatar';
import { ProfileEditModal, useCandidateProfile } from '@/modules/cv-studio';
import { useAuth } from '@/modules/auth';
import { usePipeline } from '@/modules/pipeline';
import { useIntegrationsContext } from '@/contexts/IntegrationsContext';
import { IntegrationCard } from '@/components/molecules/IntegrationCard';
import { IntegrationSheet } from '@/components/molecules/IntegrationSheet';
import { IntegrationSkeleton } from '@/components/molecules/IntegrationSkeleton';

export default function ProfileScreen() {
  const { isDesktop, isTablet, isTabletUp, gutter } = useResponsive();
  const dockClearance = useDockClearance(undefined, 28);

  const { profile, isLoading, error, getProfile, updateProfile } = useCandidateProfile();
  const { user, subscription, wallet, isLoading: isAuthLoading, logout } = useAuth();
  const {
    countsByStage,
    isLoading: isPipelineLoading,
    error: pipelineError,
  } = usePipeline();
  const {
    integrations,
    isLoading: isIntegrationsLoading,
    connect,
    disconnect,
    sync,
  } = useIntegrationsContext();

  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [selectedIntegration, setSelectedIntegration] = useState<any>(null);
  const [isSheetVisible, setIsSheetVisible] = useState(false);

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setSignOutError(null);
    setIsSigningOut(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      await logout();
      router.replace('/login' as any);
    } catch (err: any) {
      setSignOutError(err?.message || 'Unable to sign out right now. Please try again.');
    } finally {
      setIsSigningOut(false);
    }
  };

  const displayName = user?.name || profile?.fullName || 'Candidate Profile';
  const displayRole = profile?.headline || 'Professional headline not set';
  const displayLocation = profile?.location || 'Location not specified';
  const displayEmail = user?.email || profile?.contact?.email || 'No email linked';
  const planBadgeLabel = subscription
    ? `${subscription.planName.toUpperCase()} PLAN · ${wallet?.availableCredits ?? 0} CREDITS`
    : 'VERIFIED PROFILE';

  const targetRoles = profile?.preferences?.targetRoles ?? [];
  const workModels = profile?.preferences?.workModels ?? [];
  const targetLocations = profile?.preferences?.targetLocations ?? [];
  const minCompensation = profile?.preferences?.minCompensation ?? '';

  const connectedIntegrations = integrations.filter(i => i.status === 'connected');
  const interviewCount = countsByStage.interviewing ?? 0;
  const shortlistCount = countsByStage.shortlisted ?? 0;
  const scoutedCount = countsByStage.scouted ?? 0;

  const editHeaderAction = profile ? (
    <Pressable
      onPress={() => setIsEditModalVisible(true)}
      style={state => [
        styles.editHeaderButton,
        isTabletUp && styles.editHeaderButtonWide,
        process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
          ? styles.webSurfaceHover
          : null,
        state.pressed && styles.pressedFade,
        Platform.OS === 'web' && (state as { focused?: boolean }).focused
          ? styles.webFocusRing
          : null,
      ]}
      accessibilityRole="button"
      accessibilityLabel="Edit profile details and preferences">
      <Pencil size={13} color="#121212" />
      <Label style={styles.editHeaderText}>EDIT PROFILE</Label>
    </Pressable>
  ) : undefined;

  const preferencesSection = (
    <View style={[styles.section, isDesktop && styles.sectionFlushTop]}>
      <View style={styles.sectionHeader}>
        <Heading style={styles.sectionTitle}>Job Preferences & Targets</Heading>
      </View>

      <View style={[styles.preferencesCard, isTabletUp && styles.cardFlatWide]}>
        <View style={styles.preferenceBlock}>
          <Label style={styles.preferenceLabel}>TARGET ROLES</Label>
          <View style={styles.chipsRow}>
            {targetRoles.length > 0 ? (
              targetRoles.map((role, idx) => (
                <View key={`${role}-${idx}`} style={styles.roleChip}>
                  <Briefcase size={12} color="#2F4F00" />
                  <Body style={styles.roleChipText}>{role}</Body>
                </View>
              ))
            ) : (
              <Body style={styles.emptyPreferenceText}>No target roles specified yet</Body>
            )}
          </View>
        </View>

        <View style={styles.preferenceBlock}>
          <Label style={styles.preferenceLabel}>WORK MODEL PREFERENCE</Label>
          <View style={styles.chipsRow}>
            {workModels.length > 0 ? (
              workModels.map((model, idx) => (
                <View key={`${model}-${idx}`} style={styles.modelChip}>
                  <Body style={styles.modelChipText}>{model}</Body>
                </View>
              ))
            ) : (
              <Body style={styles.emptyPreferenceText}>Open to any work arrangement</Body>
            )}
          </View>
        </View>

        <View style={styles.preferenceBlock}>
          <Label style={styles.preferenceLabel}>TARGET LOCATIONS</Label>
          <View style={styles.chipsRow}>
            {targetLocations.length > 0 ? (
              targetLocations.map((loc, idx) => (
                <View key={`${loc}-${idx}`} style={styles.locationChip}>
                  <MapPin size={11} color="#5A5D54" />
                  <Body style={styles.locationChipText}>{loc}</Body>
                </View>
              ))
            ) : (
              <Body style={styles.emptyPreferenceText}>Open to any location or remote</Body>
            )}
          </View>
        </View>

        <View style={[styles.preferenceBlock, styles.preferenceBlockLast]}>
          <Label style={styles.preferenceLabel}>EXPECTED COMPENSATION</Label>
          <View style={styles.compensationRow}>
            <Banknote size={15} color="#2F4F00" />
            <Heading style={styles.compensationValue}>
              {minCompensation || 'Open to discussion'}
            </Heading>
          </View>
        </View>
      </View>
    </View>
  );

  const pipelineSection = (
    <View style={[styles.section, isDesktop && styles.sectionFlushTop]}>
      <View style={styles.sectionHeader}>
        <Heading style={styles.sectionTitle}>Hiring Pipeline</Heading>
        <Pressable
          onPress={() => router.push('/jobs' as any)}
          style={state => [
            styles.viewTrackerBtn,
            process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
              ? styles.webLinkHover
              : null,
            state.pressed && styles.pressedFade,
            Platform.OS === 'web' && (state as { focused?: boolean }).focused
              ? styles.webFocusRing
              : null,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Open hiring pipeline tracker">
          <Body style={styles.viewTrackerLink}>Open tracker</Body>
        </Pressable>
      </View>

      {pipelineError ? (
        <View style={styles.inlineWarning} accessibilityLiveRegion="polite">
          <AlertCircle size={14} color="#991B1B" />
          <Body style={styles.inlineWarningText}>Pipeline counts unavailable right now.</Body>
        </View>
      ) : null}

      <View style={styles.metricsContainer}>
        <Pressable
          onPress={() => router.push('/jobs?stage=interviewing' as any)}
          style={state => [
            styles.metricBox,
            isTabletUp && styles.metricBoxCompact,
            process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
              ? styles.webCardHover
              : null,
            state.pressed && styles.pressedFade,
            Platform.OS === 'web' && (state as { focused?: boolean }).focused
              ? styles.webFocusRing
              : null,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`View ${interviewCount} applications in Interview Loop`}>
          <Briefcase size={15} color="#121212" />
          <Display style={styles.metricValue}>{isPipelineLoading ? '-' : interviewCount}</Display>
          <Body style={styles.metricLabel}>Interview Loop</Body>
        </Pressable>

        <Pressable
          onPress={() => router.push('/jobs?stage=shortlisted' as any)}
          style={state => [
            styles.metricBox,
            isTabletUp && styles.metricBoxCompact,
            process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
              ? styles.webCardHover
              : null,
            state.pressed && styles.pressedFade,
            Platform.OS === 'web' && (state as { focused?: boolean }).focused
              ? styles.webFocusRing
              : null,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`View ${shortlistCount} shortlisted applications`}>
          <TrendingUp size={15} color="#2F4F00" />
          <Display style={[styles.metricValue, styles.metricValueAccent]}>
            {isPipelineLoading ? '-' : shortlistCount}
          </Display>
          <Body style={styles.metricLabel}>Shortlisted</Body>
        </Pressable>

        <Pressable
          onPress={() => router.push('/jobs?stage=scouted' as any)}
          style={state => [
            styles.metricBox,
            isTabletUp && styles.metricBoxCompact,
            process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
              ? styles.webCardHover
              : null,
            state.pressed && styles.pressedFade,
            Platform.OS === 'web' && (state as { focused?: boolean }).focused
              ? styles.webFocusRing
              : null,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`View ${scoutedCount} AI scouted roles`}>
          <Bot size={15} color="#5A5D54" />
          <Display style={styles.metricValue}>{isPipelineLoading ? '-' : scoutedCount}</Display>
          <Body style={styles.metricLabel}>AI Scouted</Body>
        </Pressable>
      </View>
    </View>
  );

  const integrationsSection = (
    <View style={[styles.section, isDesktop && styles.sectionFlushTop]}>
      <View style={styles.sectionHeader}>
        <Heading style={styles.sectionTitle}>
          Integrations · {connectedIntegrations.length}
        </Heading>
        <Pressable
          onPress={() => router.push('/integrations' as any)}
          style={state => [
            styles.viewTrackerBtn,
            process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
              ? styles.webLinkHover
              : null,
            state.pressed && styles.pressedFade,
            Platform.OS === 'web' && (state as { focused?: boolean }).focused
              ? styles.webFocusRing
              : null,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Manage all integrations">
          <Body style={styles.viewTrackerLink}>Manage all</Body>
        </Pressable>
      </View>

      {isIntegrationsLoading ? (
        <View style={styles.integrationsGrid}>
          {[1, 2].map(idx => (
            <IntegrationSkeleton key={idx} />
          ))}
        </View>
      ) : connectedIntegrations.length > 0 ? (
        <View style={styles.integrationsGrid}>
          {connectedIntegrations.map(integration => (
            <IntegrationCard
              key={integration.id}
              integration={integration}
              onPress={() => {
                setSelectedIntegration(integration);
                setIsSheetVisible(true);
              }}
              onSync={(id: string) => sync(id as any)}
              onDisconnect={(id: string) => disconnect(id as any)}
            />
          ))}
        </View>
      ) : (
        <View style={[styles.emptyStateCard, isTabletUp && styles.cardFlatWide]}>
          <View style={styles.emptyStateIcon}>
            <FileText size={26} color="#5A5D54" />
          </View>
          <Heading style={styles.emptyStateTitle}>No apps connected yet</Heading>
          <Body style={styles.emptyStateBody}>
            Connect your favorite tools to sync data and automate your job search.
          </Body>
          <Pressable
            onPress={() => router.push('/integrations' as any)}
            style={state => [
              styles.emptyStateButton,
              isTabletUp && styles.emptyStateButtonWide,
              process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                ? styles.webSurfaceHover
                : null,
              state.pressed && styles.emptyStateButtonPressed,
              Platform.OS === 'web' && (state as { focused?: boolean }).focused
                ? styles.webFocusRing
                : null,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Connect an app">
            <Label style={styles.emptyStateButtonText}>Connect an app</Label>
          </Pressable>
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: dockClearance }}>
        <View
          style={[
            styles.contentWrapper,
            isTablet && styles.contentWrapperTablet,
            isDesktop && styles.contentWrapperDesktop,
            { paddingHorizontal: gutter },
          ]}>
          <WorkspaceHeader
            eyebrow="CANDIDATE DOSSIER"
            title="Profile"
            rightAccessory={editHeaderAction}
          />

          {(isLoading || isAuthLoading) && !profile ? (
            <View style={styles.stateBox} accessibilityLiveRegion="polite">
              <ActivityIndicator size="small" color="#121212" />
              <Body style={styles.stateBody}>Loading your candidate profile...</Body>
            </View>
          ) : error && !profile ? (
            <View style={styles.stateBox} accessibilityLiveRegion="polite">
              <AlertCircle size={22} color="#991B1B" />
              <Heading style={styles.stateTitle}>Unable to load profile</Heading>
              <Body style={styles.stateBody}>{error}</Body>
              <Pressable
                onPress={() => getProfile()}
                style={state => [
                  styles.retryBtn,
                  state.pressed && styles.pressedFade,
                  Platform.OS === 'web' && (state as { focused?: boolean }).focused
                    ? styles.webFocusRing
                    : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Retry loading profile">
                <Label style={styles.retryBtnText}>RETRY</Label>
              </Pressable>
            </View>
          ) : !profile ? (
            <View style={styles.stateBox}>
              <Heading style={styles.stateTitle}>No profile found</Heading>
              <Body style={styles.stateBody}>
                Refresh to load your candidate identity and job preferences.
              </Body>
              <Pressable
                onPress={() => getProfile()}
                style={state => [
                  styles.retryBtn,
                  state.pressed && styles.pressedFade,
                  Platform.OS === 'web' && (state as { focused?: boolean }).focused
                    ? styles.webFocusRing
                    : null,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Refresh profile">
                <Label style={styles.retryBtnText}>REFRESH</Label>
              </Pressable>
            </View>
          ) : (
            <>
              {/* Identity Anchor Card: Compact Horizontal Banner on Tablet/Desktop, Centered Card on Mobile */}
              {isTabletUp ? (
                <View style={styles.profileBanner}>
                  <View style={styles.bannerLeft}>
                    <CandidateAvatar size={54} name={displayName} tone="dark" />
                    <View style={styles.bannerTextCol}>
                      <Heading style={styles.bannerName}>{displayName}</Heading>
                      <Body style={styles.bannerRole} numberOfLines={1}>
                        {displayRole}
                      </Body>
                      <View style={styles.bannerMetaRow}>
                        <View style={styles.metaItem}>
                          <MapPin size={12} color="#D1D5DB" />
                          <Body style={styles.metaText}>{displayLocation}</Body>
                        </View>
                        <View style={styles.metaItem}>
                          <Mail size={12} color="#D1D5DB" />
                          <Body style={styles.metaText}>{displayEmail}</Body>
                        </View>
                      </View>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => router.push('/billing' as any)}
                    style={state => [
                      styles.verifiedBadge,
                      styles.verifiedBadgeWide,
                      process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                        ? styles.webBadgeDarkHover
                        : null,
                      state.pressed && styles.pressedFade,
                      Platform.OS === 'web' && (state as { focused?: boolean }).focused
                        ? styles.webFocusRingOnDark
                        : null,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Open billing plans and AI credit wallet">
                    <ShieldCheck size={14} color="#B8F23E" />
                    <Label style={styles.verifiedText}>{planBadgeLabel}</Label>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.profileCard}>
                  <CandidateAvatar size={64} name={displayName} tone="dark" />
                  <Heading style={styles.name}>{displayName}</Heading>
                  <Body style={styles.role}>{displayRole}</Body>

                  <View style={styles.metaRow}>
                    <View style={styles.metaItem}>
                      <MapPin size={12} color="#D1D5DB" />
                      <Body style={styles.metaText}>{displayLocation}</Body>
                    </View>
                    <View style={styles.metaItem}>
                      <Mail size={12} color="#D1D5DB" />
                      <Body style={styles.metaText}>{displayEmail}</Body>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => router.push('/billing' as any)}
                    style={state => [
                      styles.verifiedBadge,
                      state.pressed && styles.pressedFade,
                      Platform.OS === 'web' && (state as { focused?: boolean }).focused
                        ? styles.webFocusRingOnDark
                        : null,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Open billing plans and AI credit wallet">
                    <ShieldCheck size={13} color="#B8F23E" />
                    <Label style={styles.verifiedText}>{planBadgeLabel}</Label>
                  </Pressable>
                </View>
              )}

              {/* Middle Section: Balanced 2-Column Split on Desktop, Stacked on Tablet/Mobile */}
              {isDesktop ? (
                <View style={styles.desktopSplitRow}>
                  <View style={styles.desktopSplitLeft}>{preferencesSection}</View>
                  <View style={styles.desktopSplitRight}>
                    {pipelineSection}
                    {integrationsSection}
                  </View>
                </View>
              ) : (
                <>
                  {preferencesSection}
                  {pipelineSection}
                  {integrationsSection}
                </>
              )}

              {/* Section: Career Preparation & Tools */}
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Heading style={styles.sectionTitle}>Career Tools</Heading>
                </View>

                <View
                  style={[
                    styles.toolsContainer,
                    isTablet && styles.toolsGridTablet,
                    isDesktop && styles.toolsGridDesktop,
                  ]}>
                  <Pressable
                    onPress={() => router.push('/cv' as any)}
                    style={state => [
                      styles.toolCard,
                      isTabletUp && styles.toolCardWide,
                      process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                        ? styles.webCardHover
                        : null,
                      state.pressed && styles.pressedFade,
                      Platform.OS === 'web' && (state as { focused?: boolean }).focused
                        ? styles.webFocusRing
                        : null,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Open CV Studio and ATS Tailor">
                    <View style={styles.toolIconCircle}>
                      <FileText size={18} color="#121212" />
                    </View>
                    <View style={styles.toolContent}>
                      <Heading style={styles.toolTitle}>CV Studio & ATS Tailor</Heading>
                      <Body style={styles.toolSub}>
                        Master dossier with achievements & ATS keyword alignment.
                      </Body>
                    </View>
                  </Pressable>

                  <Pressable
                    onPress={() => router.push('/billing' as any)}
                    style={state => [
                      styles.toolCard,
                      isTabletUp && styles.toolCardWide,
                      process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                        ? styles.webCardHover
                        : null,
                      state.pressed && styles.pressedFade,
                      Platform.OS === 'web' && (state as { focused?: boolean }).focused
                        ? styles.webFocusRing
                        : null,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Manage billing plans and AI credits">
                    <View style={styles.toolIconCircle}>
                      <Banknote size={18} color="#121212" />
                    </View>
                    <View style={styles.toolContent}>
                      <Heading style={styles.toolTitle}>AI Credits & Subscription</Heading>
                      <Body style={styles.toolSub}>
                        Manage plan allowance, credit top-ups, and ledger history.
                      </Body>
                    </View>
                  </Pressable>

                  <Pressable
                    onPress={() => router.push('/agent' as any)}
                    style={state => [
                      styles.toolCard,
                      styles.toolCardHighlighted,
                      isTabletUp && styles.toolCardWide,
                      process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                        ? styles.webCardHover
                        : null,
                      state.pressed && styles.pressedFade,
                      Platform.OS === 'web' && (state as { focused?: boolean }).focused
                        ? styles.webFocusRing
                        : null,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel="Open AI Career Hunter Co-Pilot">
                    <View style={[styles.toolIconCircle, styles.toolIconLime]}>
                      <Bot size={18} color="#121212" />
                    </View>
                    <View style={styles.toolContent}>
                      <Heading style={styles.toolTitle}>AI Career Hunter Co-Pilot</Heading>
                      <Body style={styles.toolSub}>
                        Targeted discovery across curated role feeds & career boards.
                      </Body>
                    </View>
                  </Pressable>
                </View>
              </View>

              {/* Section: Session / Sign out */}
              <View style={styles.signOutSection}>
                {signOutError ? (
                  <View style={styles.inlineWarning} accessibilityLiveRegion="polite">
                    <AlertCircle size={14} color="#991B1B" />
                    <Body style={styles.inlineWarningText}>{signOutError}</Body>
                  </View>
                ) : null}

                <Pressable
                  onPress={handleSignOut}
                  disabled={isSigningOut}
                  style={state => [
                    styles.signOutButton,
                    isTabletUp && styles.signOutButtonWide,
                    isSigningOut && styles.disabledButton,
                    process.env.EXPO_OS === 'web' &&
                    !isSigningOut &&
                    (state as { hovered?: boolean }).hovered
                      ? styles.webSignOutHover
                      : null,
                    state.pressed && !isSigningOut && styles.pressedFade,
                    Platform.OS === 'web' && (state as { focused?: boolean }).focused
                      ? styles.webFocusRing
                      : null,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ busy: isSigningOut, disabled: isSigningOut }}
                  accessibilityLabel="Sign out of JobHub">
                  {isSigningOut ? (
                    <ActivityIndicator size="small" color="#991B1B" />
                  ) : (
                    <>
                      <LogOut size={15} color="#991B1B" strokeWidth={2.2} />
                      <Text style={styles.signOutText}>Sign out of JobHub</Text>
                    </>
                  )}
                </Pressable>
                <Text style={styles.buildInfoText}>
                  JobHub v1.0.0 · Career Operating System
                </Text>
              </View>
            </>
          )}
        </View>
      </ScrollView>

      {/* Profile Edit Modal */}
      <ProfileEditModal
        visible={isEditModalVisible}
        profile={profile}
        onClose={() => setIsEditModalVisible(false)}
        onSave={async dto => {
          await updateProfile(dto);
        }}
      />

      {/* Integration Sheet */}
      {selectedIntegration && (
        <IntegrationSheet
          integration={selectedIntegration}
          visible={isSheetVisible}
          onClose={() => setIsSheetVisible(false)}
          onConnect={async () => {
            await connect(selectedIntegration.id);
          }}
          onDisconnect={async () => {
            await disconnect(selectedIntegration.id);
          }}
          onToggleFeature={async () => {
            // No-op for profile view
          }}
          isConnecting={false}
          isDisconnecting={false}
          isSyncing={null}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  contentWrapper: {
    width: '100%',
    maxWidth: Layout.maxWidthContent,
    alignSelf: 'center',
  },
  contentWrapperTablet: {
    maxWidth: Layout.maxWidthWide,
  },
  contentWrapperDesktop: {
    maxWidth: Layout.maxWidthWorkspace,
  },
  cardFlatWide: {
    borderRadius: Radius.md,
    borderCurve: 'continuous',
    boxShadow: 'none',
  },
  editHeaderButton: {
    ...ControlPresets.secondaryOutline,
    flexShrink: 0,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  editHeaderButtonWide: {
    minHeight: 40,
    borderRadius: Radius.full,
    borderCurve: 'continuous',
  },
  editHeaderText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: 0.5,
  },
  stateBox: {
    paddingHorizontal: 24,
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  stateTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#121212',
    textAlign: 'center',
  },
  stateBody: {
    fontSize: 13,
    lineHeight: 19,
    color: '#5A5D54',
    textAlign: 'center',
    maxWidth: 300,
  },
  retryBtn: {
    marginTop: 4,
    minHeight: 44,
    minWidth: 110,
    backgroundColor: '#121212',
    borderRadius: Radius.full,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  retryBtnText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  profileBanner: {
    ...SurfacePresets.heroDark,
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 16,
  },
  bannerLeft: {
    flex: 1,
    minWidth: 260,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  bannerTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  bannerName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  bannerRole: {
    fontSize: 13,
    color: '#D1D5DB',
  },
  bannerMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    alignItems: 'center',
    marginTop: 2,
  },
  profileCard: {
    ...SurfacePresets.heroDark,
    borderRadius: Radius.lg,
    padding: 22,
    alignItems: 'center',
    gap: 10,
  },
  name: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  role: {
    fontSize: 13,
    color: '#D1D5DB',
    textAlign: 'center',
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontSize: 12,
    color: '#D1D5DB',
  },
  verifiedBadge: {
    marginTop: 4,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1C1E1A',
    borderWidth: 1,
    borderColor: '#2A2D26',
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  verifiedBadgeWide: {
    marginTop: 0,
    minHeight: 40,
    borderRadius: Radius.full,
    paddingHorizontal: 14,
  },
  verifiedText: {
    fontSize: 11,
    color: '#B8F23E',
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  desktopSplitRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 20,
    marginTop: 22,
  },
  desktopSplitLeft: {
    flex: 1.15,
    minWidth: 0,
  },
  desktopSplitRight: {
    flex: 0.85,
    minWidth: 0,
    gap: 20,
  },
  section: {
    marginTop: 22,
    gap: 12,
  },
  sectionFlushTop: {
    marginTop: 0,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 2,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: 0.1,
  },
  viewTrackerBtn: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: Radius.full,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  viewTrackerLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2F4F00',
  },
  preferencesCard: {
    ...SurfacePresets.cardStatic,
    borderRadius: Radius.md,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 14,
  },
  preferenceBlock: {
    gap: 8,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F4F6F0',
  },
  preferenceBlockLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  preferenceLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#5A5D54',
    letterSpacing: 0.4,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  roleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EFFCD3',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#B8F23E',
  },
  roleChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#2F4F00',
  },
  modelChip: {
    backgroundColor: '#EFFCD3',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: '#B8F23E',
  },
  modelChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#2F4F00',
  },
  locationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F4F6F0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
  },
  locationChipText: {
    fontSize: 11,
    fontWeight: '500',
    color: '#5A5D54',
  },
  emptyPreferenceText: {
    fontSize: 12,
    color: '#5A5D54',
    fontStyle: 'italic',
  },
  compensationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  compensationValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#121212',
  },
  inlineWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  inlineWarningText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#991B1B',
  },
  metricsContainer: {
    flexDirection: 'row',
    gap: 10,
  },
  metricBox: {
    ...SurfacePresets.cardInteractive,
    flex: 1,
    minHeight: 92,
    borderRadius: Radius.md,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  metricBoxCompact: {
    minHeight: 82,
    borderRadius: Radius.md,
    boxShadow: 'none',
  },
  metricValue: {
    fontSize: 20,
    lineHeight: 24,
    color: '#121212',
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  metricValueAccent: {
    color: '#2F4F00',
  },
  metricLabel: {
    fontSize: 11,
    color: '#5A5D54',
    fontWeight: '600',
    textAlign: 'center',
  },
  toolsContainer: {
    gap: 10,
  },
  toolsGridTablet: {
    ...(process.env.EXPO_OS === 'web'
      ? ({
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 12,
        } as any)
      : {
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: 12,
        }),
  },
  toolsGridDesktop: {
    ...(process.env.EXPO_OS === 'web'
      ? ({
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 12,
        } as any)
      : {
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: 12,
        }),
  },
  toolCard: {
    ...SurfacePresets.cardInteractive,
    minHeight: 74,
    borderRadius: Radius.md,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  toolCardWide: {
    height: '100%',
    alignItems: 'flex-start',
    borderRadius: Radius.md,
    boxShadow: 'none',
  },
  toolCardHighlighted: {
    borderColor: '#C5D89B',
  },
  toolIconCircle: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    backgroundColor: '#F4F6F0',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  toolIconLime: {
    backgroundColor: '#B8F23E',
  },
  toolContent: {
    flex: 1,
    gap: 2,
  },
  toolTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#121212',
  },
  toolSub: {
    fontSize: 12,
    color: '#5A5D54',
    lineHeight: 17,
  },
  integrationsGrid: {
    gap: 10,
  },
  emptyStateCard: {
    ...SurfacePresets.cardStatic,
    borderRadius: Radius.md,
    padding: 20,
    alignItems: 'center',
    gap: 10,
  },
  emptyStateIcon: {
    width: 48,
    height: 48,
    borderRadius: Radius.full,
    backgroundColor: '#F4F6F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyStateTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#121212',
    textAlign: 'center',
  },
  emptyStateBody: {
    fontSize: 13,
    color: '#5A5D54',
    textAlign: 'center',
    lineHeight: 18,
  },
  emptyStateButton: {
    minHeight: 44,
    minWidth: 140,
    marginTop: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  emptyStateButtonWide: {
    borderRadius: Radius.full,
    minHeight: 40,
    paddingHorizontal: 16,
  },
  emptyStateButtonPressed: {
    backgroundColor: '#F4F6F0',
  },
  emptyStateButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: 0.3,
  },
  signOutSection: {
    marginTop: 26,
    alignItems: 'center',
    gap: 10,
  },
  signOutButton: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    maxWidth: 320,
    alignSelf: 'center',
    backgroundColor: '#FFF5F5',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: Radius.full,
    paddingVertical: 10,
    paddingHorizontal: 18,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  signOutButtonWide: {
    maxWidth: 240,
    minHeight: 42,
    borderRadius: Radius.full,
  },
  signOutText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#991B1B',
    letterSpacing: 0.2,
  },
  disabledButton: {
    opacity: 0.65,
  },
  buildInfoText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#5A5D54',
    letterSpacing: 0.3,
  },
  pressedFade: {
    opacity: 0.78,
  },
  webSurfaceHover: {
    backgroundColor: '#F4F6F0',
  },
  webCardHover: {
    backgroundColor: '#FAFBF7',
    borderColor: Colors.light.borderStrong,
  },
  webLinkHover: {
    backgroundColor: '#EFFCD3',
  },
  webBadgeDarkHover: {
    backgroundColor: '#252822',
  },
  webSignOutHover: {
    backgroundColor: '#FEE2E2',
  },
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 2,
  } as any,
  webFocusRingOnDark: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#B8F23E',
    outlineOffset: 2,
  } as any,
});
