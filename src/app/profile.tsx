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
  Briefcase,
  Calendar,
  Coins,
  FileText,
  LogOut,
  Mail,
  MapPin,
  Pencil,
  ShieldCheck,
} from 'lucide-react-native';
import { Colors, ControlPresets, Layout, Radius, SurfacePresets } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { useDockClearance } from '@/components/organisms/floating-dock';
import { WorkspaceHeader } from '@/components/organisms/workspace-header';
import { Body, Heading, Label, Text } from '@/components/atoms/typography';
import { CandidateAvatar } from '@/components/atoms/candidate-avatar';
import { ProfileEditModal, useCandidateProfile } from '@/modules/cv-studio';
import { useAuth } from '@/modules/auth';
import { formatShortRenewalDate } from '@/modules/billing';

const UPCOMING_INTEGRATIONS = [
  { id: 'gmail', label: 'Gmail', icon: Mail },
  { id: 'google_calendar', label: 'Google Calendar', icon: Calendar },
  { id: 'google_drive', label: 'Google Drive', icon: FileText },
] as const;

export default function ProfileScreen() {
  const { isDesktop, isTablet, isTabletUp, gutter } = useResponsive();
  const dockClearance = useDockClearance(undefined, 28);

  const { profile, isLoading, error, getProfile, updateProfile } = useCandidateProfile();
  const { user, subscription, wallet, isLoading: isAuthLoading, logout } = useAuth();

  const [isEditModalVisible, setIsEditModalVisible] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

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

  const availableCredits = wallet?.availableCredits ?? 0;
  const monthlyCredits = Math.floor((wallet?.monthlyAllowanceMicroUsd ?? 0) / 1000);
  const topupCredits = Math.floor((wallet?.topupBalanceMicroUsd ?? 0) / 1000);
  const renewalDate =
    subscription?.planSlug && subscription.planSlug !== 'free'
      ? formatShortRenewalDate(subscription.currentPeriodEnd)
      : '';

  const planBadgeLabel = subscription
    ? `${subscription.planName} Plan · ${availableCredits.toLocaleString()} credits`
    : null;

  const targetRoles = profile?.preferences?.targetRoles ?? [];
  const workModels = profile?.preferences?.workModels ?? [];
  const targetLocations = profile?.preferences?.targetLocations ?? [];
  const minCompensation = profile?.preferences?.minCompensation ?? '';

  const editHeaderAction = profile ? (
    <Pressable
      onPress={() => setIsEditModalVisible(true)}
      style={state => [
        styles.editHeaderButton,
        process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
          ? styles.webSurfaceHover
          : null,
        state.pressed && styles.pressedFade,
      ]}
      accessibilityRole="button"
      accessibilityLabel="Edit profile details and preferences">
      <Pencil size={13} color="#121212" />
      <Label style={styles.editHeaderText}>Edit Profile</Label>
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

  const planSection = (
    <View style={[styles.section, isDesktop && styles.sectionFlushTop]}>
      <View style={styles.sectionHeader}>
        <Heading style={styles.sectionTitle}>Plan & AI Credits</Heading>
      </View>

      <View style={[styles.planCard, isTabletUp && styles.cardFlatWide]}>
        <View style={styles.planTopRow}>
          <View style={styles.planCreditsGroup}>
            <Coins size={18} color="#2F4F00" />
            <Heading style={styles.planBalanceText}>
              {availableCredits.toLocaleString()} credits available
            </Heading>
          </View>
          {subscription ? (
            <View style={styles.planChip}>
              <Label style={styles.planChipText}>{subscription.planName}</Label>
            </View>
          ) : null}
        </View>

        <Body style={styles.planMetaText}>
          Monthly: {monthlyCredits.toLocaleString()} cr · Top-up: {topupCredits.toLocaleString()} cr
          {renewalDate ? ` · Resets ${renewalDate}` : ''}
        </Body>

        <Pressable
          onPress={() => router.push('/billing' as any)}
          style={state => [
            styles.billingButton,
            process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
              ? styles.webDarkHover
              : null,
            state.pressed && styles.pressedFade,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Manage billing plans and AI credits">
          <Label style={styles.billingButtonText}>Manage Billing & Credits</Label>
        </Pressable>
      </View>
    </View>
  );

  const integrationsSection = (
    <View style={[styles.section, isDesktop && styles.sectionTightTop]}>
      <View style={styles.sectionHeader}>
        <Heading style={styles.sectionTitle}>Integrations</Heading>
        <View style={styles.comingSoonPill}>
          <Label style={styles.comingSoonPillText}>Coming soon</Label>
        </View>
      </View>

      <View style={[styles.integrationsCard, isTabletUp && styles.cardFlatWide]}>
        <Body style={styles.integrationsDesc}>
          Sync interview invites from Gmail, schedule reminders in Google Calendar, and import CVs from Google Drive.
        </Body>
        <View style={styles.chipsRow}>
          {UPCOMING_INTEGRATIONS.map(item => {
            const IconComp = item.icon;
            return (
              <View key={item.id} style={styles.integrationChip}>
                <IconComp size={13} color="#5A5D54" />
                <Body style={styles.integrationChipText}>{item.label}</Body>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );

  const signOutSection = (
    <View style={styles.signOutSection}>
      {signOutError ? (
        <View style={[styles.inlineWarning, styles.signOutWarning]} accessibilityLiveRegion="polite">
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
                ]}
                accessibilityRole="button"
                accessibilityLabel="Retry loading profile">
                <Label style={styles.retryBtnText}>Retry</Label>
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
                ]}
                accessibilityRole="button"
                accessibilityLabel="Refresh profile">
                <Label style={styles.retryBtnText}>Refresh</Label>
              </Pressable>
            </View>
          ) : (
            <>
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

                  {planBadgeLabel ? (
                    <Pressable
                      onPress={() => router.push('/billing' as any)}
                      style={state => [
                        styles.planBadgeDark,
                        process.env.EXPO_OS === 'web' && (state as { hovered?: boolean }).hovered
                          ? styles.webBadgeDarkHover
                          : null,
                        state.pressed && styles.pressedFade,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Open billing plans and AI credit wallet">
                      <ShieldCheck size={14} color="#B8F23E" />
                      <Label style={styles.planBadgeDarkText}>{planBadgeLabel}</Label>
                    </Pressable>
                  ) : null}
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

                  {planBadgeLabel ? (
                    <Pressable
                      onPress={() => router.push('/billing' as any)}
                      style={state => [
                        styles.planBadgeDark,
                        state.pressed && styles.pressedFade,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Open billing plans and AI credit wallet">
                      <ShieldCheck size={14} color="#B8F23E" />
                      <Label style={styles.planBadgeDarkText}>{planBadgeLabel}</Label>
                    </Pressable>
                  ) : null}
                </View>
              )}

              {isDesktop ? (
                <View style={styles.desktopSplitRow}>
                  <View style={styles.desktopSplitLeft}>{preferencesSection}</View>
                  <View style={styles.desktopSplitRight}>
                    {planSection}
                    {integrationsSection}
                  </View>
                </View>
              ) : (
                <>
                  {preferencesSection}
                  {planSection}
                  {integrationsSection}
                </>
              )}

              {signOutSection}
            </>
          )}
        </View>
      </ScrollView>

      <ProfileEditModal
        visible={isEditModalVisible}
        profile={profile}
        onClose={() => setIsEditModalVisible(false)}
        onSave={async dto => {
          await updateProfile(dto);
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
    paddingHorizontal: 16,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  editHeaderText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#121212',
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
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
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
  planBadgeDark: {
    marginTop: 4,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1C1E1A',
    borderWidth: 1,
    borderColor: '#2A2D26',
    borderRadius: Radius.full,
    paddingHorizontal: 14,
    paddingVertical: 8,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  planBadgeDarkText: {
    fontSize: 12,
    color: '#B8F23E',
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  desktopSplitRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 20,
    marginTop: 22,
  },
  desktopSplitLeft: {
    flex: 1.3,
    minWidth: 0,
  },
  desktopSplitRight: {
    flex: 0.9,
    minWidth: 0,
    gap: 20,
  },
  section: {
    marginTop: 22,
    gap: 10,
  },
  sectionFlushTop: {
    marginTop: 0,
  },
  sectionTightTop: {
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
  preferencesCard: {
    ...SurfacePresets.cardStatic,
    borderRadius: Radius.md,
    paddingHorizontal: 18,
    paddingVertical: 16,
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
  planCard: {
    ...SurfacePresets.cardStatic,
    borderRadius: Radius.md,
    padding: 18,
    gap: 12,
  },
  planTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  planCreditsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  planBalanceText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#121212',
    fontVariant: ['tabular-nums'],
  },
  planChip: {
    backgroundColor: '#EFFCD3',
    borderWidth: 1,
    borderColor: '#B8F23E',
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  planChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2F4F00',
  },
  planMetaText: {
    fontSize: 12.5,
    color: '#5A5D54',
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
  billingButton: {
    ...ControlPresets.primaryObsidian,
    minHeight: 44,
    paddingHorizontal: 18,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  billingButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  comingSoonPill: {
    backgroundColor: '#F4F6F0',
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  comingSoonPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#5A5D54',
  },
  integrationsCard: {
    ...SurfacePresets.cardStatic,
    borderRadius: Radius.md,
    padding: 18,
    gap: 12,
  },
  integrationsDesc: {
    fontSize: 12.5,
    color: '#5A5D54',
    lineHeight: 18,
  },
  integrationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F4F6F0',
    borderWidth: 1,
    borderColor: Colors.light.border,
    borderRadius: Radius.full,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  integrationChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#121212',
  },
  signOutSection: {
    marginTop: 28,
    alignItems: 'center',
    gap: 10,
  },
  signOutWarning: {
    maxWidth: 360,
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
    flex: 1,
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
    paddingHorizontal: 18,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  signOutButtonWide: {
    maxWidth: 240,
    minHeight: 44,
  },
  signOutText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#991B1B',
  },
  disabledButton: {
    opacity: 0.65,
  },
  pressedFade: {
    opacity: 0.78,
  },
  webSurfaceHover: {
    backgroundColor: '#F4F6F0',
  },
  webDarkHover: {
    backgroundColor: '#252622',
  },
  webBadgeDarkHover: {
    backgroundColor: '#252822',
  },
  webSignOutHover: {
    backgroundColor: '#FEE2E2',
  },
});
