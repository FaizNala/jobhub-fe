import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AlertCircle, Briefcase } from 'lucide-react-native';
import { Colors, Radius } from '@/constants/theme';
import { BrandWordmark } from '@/components/atoms/brand-wordmark';
import { DisplayText, Text } from '@/components/atoms/typography';
import { AuthStorysetIllustration } from '@/components/atoms/auth-storyset-illustration';

export interface AuthLayoutProps {
  title: string;
  subtitle: string;
  errorMessage?: string | null;
  children: React.ReactNode;
  socialAuth?: React.ReactNode;
  switcherText: string;
  switcherActionLabel: string;
  onSwitcherPress: () => void;
}

export function AuthLayout({
  title,
  subtitle,
  errorMessage,
  children,
  socialAuth,
  switcherText,
  switcherActionLabel,
  onSwitcherPress,
}: AuthLayoutProps) {
  const { width } = useWindowDimensions();
  const isWide = width >= 960;
  const isTablet = width >= 768 && width < 960;
  const wideIllustWidth = Math.min(420, Math.max(280, Math.round(width * 0.36)));
  const wideIllustHeight = Math.round(wideIllustWidth * (896 / 1200));
  const mobileIllustWidth = Math.min(240, Math.max(180, width - 80));
  const mobileIllustHeight = Math.round(mobileIllustWidth * (896 / 1200));

  const renderFormContent = () => (
    <View style={styles.formContainer}>
      {/* Brand Header (matches Splash & Onboarding wordmark lockup) */}
      <BrandWordmark size={22} />

      {/* Title & Subtitle */}
      <View style={styles.headerBlock}>
        <DisplayText style={[styles.pageTitle, !isWide && styles.pageTitleMobile]}>
          {title}
        </DisplayText>
        <Text style={styles.pageSubtitle}>{subtitle}</Text>
      </View>

      {/* Error Message */}
      {errorMessage ? (
        <View style={styles.errorBanner} accessibilityLiveRegion="polite">
          <AlertCircle size={15} color="#7A5806" style={styles.errorIcon} />
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      {/* Form Fields & Submit Button */}
      {children}

      {/* Optional OAuth Section */}
      {socialAuth ? (
        <>
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.dividerLine} />
          </View>
          {socialAuth}
        </>
      ) : null}

      {/* Switcher */}
      <View style={styles.switchRow}>
        <Text style={styles.switchText}>{switcherText}</Text>
        <Pressable
          onPress={onSwitcherPress}
          style={state => [
            styles.switchAction,
            state.pressed && styles.pressedFade,
            Platform.OS === 'web' && (state as { focused?: boolean }).focused
              ? styles.webFocusRing
              : null,
          ]}
          accessibilityRole="button"
          accessibilityLabel={switcherActionLabel}>
          <Text style={styles.switchLink}>{switcherActionLabel}</Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardContainer}>
        {isWide ? (
          /* Wide Desktop Open Split Layout (>= 960px, pure white canvas) */
          <View style={styles.wideOuter}>
            <View style={styles.wideContainer}>
              <View style={styles.wideFormSide}>{renderFormContent()}</View>

              <View style={styles.wideIllustrationSide}>
                <View style={styles.illustrationFrame}>
                  <AuthStorysetIllustration
                    width={wideIllustWidth}
                    height={wideIllustHeight}
                  />
                  <View style={styles.illustrationTextGroup}>
                    <View style={styles.illustrationBadge}>
                      <Briefcase size={14} color="#121212" />
                      <Text style={styles.illustrationBadgeText}>
                        Built for modern professionals
                      </Text>
                    </View>
                    <DisplayText style={styles.illustrationTitle}>
                      Your next career leap, organized.
                    </DisplayText>
                    <Text style={styles.illustrationSubtitle}>
                      Track applications, tailor CVs, and bypass recruiter noise.
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
        ) : (
          /* Mobile & Tablet Open White Canvas Layout (< 960px) */
          <ScrollView
            style={styles.mobileScrollView}
            contentContainerStyle={[
              styles.mobileScrollContent,
              isTablet && styles.tabletScrollContent,
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View style={styles.mobileColumn}>
              <View style={styles.mobileIllustrationWrapper}>
                <AuthStorysetIllustration
                  width={mobileIllustWidth}
                  height={mobileIllustHeight}
                />
              </View>

              {renderFormContent()}
            </View>
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  keyboardContainer: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  wideOuter: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    paddingVertical: 24,
  },
  wideContainer: {
    flex: 1,
    width: '100%',
    maxWidth: 1080,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 56,
  },
  wideFormSide: {
    flex: 1,
    maxWidth: 440,
    justifyContent: 'center',
    width: '100%',
  },
  wideIllustrationSide: {
    flex: 1.1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  illustrationFrame: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    width: '100%',
    maxWidth: 460,
  },
  tabletScrollContent: {
    justifyContent: 'center',
    paddingVertical: 40,
  },
  mobileColumn: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
  },
  illustrationTextGroup: {
    alignItems: 'center',
    gap: 8,
  },
  illustrationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#B8F23E',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radius.sm,
  },
  illustrationBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#121212',
    letterSpacing: 0.2,
  },
  illustrationTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#121212',
    marginTop: 4,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  illustrationSubtitle: {
    fontSize: 13,
    color: '#5A5D54',
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 340,
  },
  mobileScrollView: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  mobileScrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 40,
    width: '100%',
  },
  mobileIllustrationWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  formContainer: {
    width: '100%',
    gap: 16,
  },
  headerBlock: {
    gap: 6,
  },
  pageTitle: {
    fontSize: 32,
    fontWeight: '900',
    color: '#121212',
    letterSpacing: -0.5,
  },
  pageTitleMobile: {
    fontSize: 26,
    letterSpacing: -0.4,
  },
  pageSubtitle: {
    fontSize: 13.5,
    lineHeight: 19,
    color: '#5A5D54',
    fontWeight: '500',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFF8E1',
    borderRadius: Radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#F3E3A7',
  },
  errorIcon: {
    flexShrink: 0,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: '#7A5806',
    fontWeight: '600',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 4,
  },
  switchText: {
    fontSize: 13,
    color: '#5A5D54',
    fontWeight: '500',
  },
  switchAction: {
    minHeight: 44,
    paddingHorizontal: 8,
    justifyContent: 'center',
    borderRadius: Radius.sm,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  switchLink: {
    fontSize: 13,
    fontWeight: '800',
    color: '#121212',
    textDecorationLine: 'underline',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.light.border,
  },
  dividerText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: Colors.light.textSecondary,
  },
  pressedFade: {
    opacity: 0.78,
  },
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 2,
  } as any,
});
