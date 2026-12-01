import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  ScrollView,
  useWindowDimensions,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import { Colors, Radius } from '@/constants/theme';
import { BrandWordmark } from '@/components/atoms/brand-wordmark';
import { DisplayText, Text } from '@/components/atoms/typography';
import { useOnboardingStore } from '@/modules/onboarding';
import { OnboardingJobsIllustration } from '@/components/atoms/onboarding-jobs-illustration';
import { OnboardingHunterIllustration } from '@/components/atoms/onboarding-hunter-illustration';
import { OnboardingCvIllustration } from '@/components/atoms/onboarding-cv-illustration';

interface SlideItem {
  id: string;
  tag: string;
  title: string;
  subtitle: string;
  illustration: React.ReactNode;
}

export default function OnboardingScreen() {
  const { width, height } = useWindowDimensions();
  const isDesktop = width >= 768;
  const maxByWidth = isDesktop ? 360 : Math.min(300, Math.max(200, width - 64));
  const maxByHeight = Math.round(height * (isDesktop ? 0.32 : 0.27));
  const illustHeight = Math.min(Math.round(maxByWidth * (896 / 1200)), Math.max(144, maxByHeight));
  const illustWidth = Math.round(illustHeight * (1200 / 896));
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
  const completeWalkthrough = useOnboardingStore((state) => state.completeWalkthrough);

  const slides: SlideItem[] = [
    {
      id: 'jobs',
      tag: 'VERIFIED ROLES',
      title: 'Zero noise. Only verified roles.',
      subtitle:
        'Bypass spam and agency recruiters. Direct access to high-signal professional positions matching your experience and goals.',
      illustration: (
        <OnboardingJobsIllustration
          width={illustWidth}
          height={illustHeight}
        />
      ),
    },
    {
      id: 'hunter',
      tag: '24/7 CAREER AGENT',
      title: 'Your personal 24/7 career agent.',
      subtitle:
        'The agent monitors market openings around the clock, tracks application pipelines, and prepares you for upcoming interviews.',
      illustration: (
        <OnboardingHunterIllustration
          width={illustWidth}
          height={illustHeight}
        />
      ),
    },
    {
      id: 'cv',
      tag: 'ATS CV STUDIO',
      title: 'Tailored resumes built to get you hired.',
      subtitle:
        'Generate clean, ATS-compliant CVs tailored for each opportunity in one tap with instant Markdown and PDF export.',
      illustration: (
        <OnboardingCvIllustration
          width={illustWidth}
          height={illustHeight}
        />
      ),
    },
  ];

  const handleNext = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (currentSlideIndex < slides.length - 1) {
      setCurrentSlideIndex((prev) => prev + 1);
    } else {
      completeWalkthrough();
      router.replace('/register');
    }
  };

  const handleBack = () => {
    Haptics.selectionAsync().catch(() => {});
    setCurrentSlideIndex((prev) => Math.max(0, prev - 1));
  };

  const handleJumpToSlide = (index: number) => {
    Haptics.selectionAsync().catch(() => {});
    setCurrentSlideIndex(index);
  };

  const handleSkip = () => {
    Haptics.selectionAsync().catch(() => {});
    completeWalkthrough();
    router.replace('/login');
  };

  const handleSignIn = () => {
    Haptics.selectionAsync().catch(() => {});
    completeWalkthrough();
    router.replace('/login');
  };

  const currentSlide = slides[currentSlideIndex];
  const isLastSlide = currentSlideIndex === slides.length - 1;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={[styles.page, isDesktop && styles.pageDesktop]}>
        {/* Balanced 3-Column Header Bar (brand stays centered with 0px shift) */}
        <View style={[styles.header, isDesktop && styles.headerDesktop]}>
          <View style={styles.headerSideSlot}>
            {currentSlideIndex > 0 ? (
              <Pressable
                onPress={handleBack}
                style={({ pressed, focused }: any) => [
                  styles.backButton,
                  Platform.OS === 'web' && focused && styles.webFocusRing,
                  pressed && styles.buttonPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Previous slide">
                <ArrowLeft size={18} color={Colors.light.text} />
              </Pressable>
            ) : null}
          </View>

          <BrandWordmark size={22} />

          <View style={[styles.headerSideSlot, styles.headerSideRight]}>
            <Pressable
              onPress={handleSkip}
              style={({ pressed, focused }: any) => [
                styles.skipButton,
                Platform.OS === 'web' && focused && styles.webFocusRing,
                pressed && styles.buttonPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Skip onboarding walkthrough">
              <Text style={styles.skipText}>Skip</Text>
            </Pressable>
          </View>
        </View>

        {/* Slide Content Area */}
        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          <View style={styles.centerColumn}>
            {/* Vector Illustration */}
            <View style={[styles.illustrationWrap, { minHeight: illustHeight }]}>
              {currentSlide.illustration}
            </View>

            {/* Slide Text Group */}
            <View style={styles.textGroup}>
              <Text style={styles.kickerText}>
                0{currentSlideIndex + 1} / 0{slides.length} · {currentSlide.tag}
              </Text>
              <DisplayText style={[styles.title, isDesktop && styles.titleDesktop]}>
                {currentSlide.title}
              </DisplayText>
              <Text style={styles.subtitle}>{currentSlide.subtitle}</Text>
            </View>
          </View>
        </ScrollView>

        {/* Bottom Action Footer */}
        <View style={[styles.footer, styles.centerColumn]}>
          {/* Interactive Pagination Dots (44x44 min touch targets, >=3:1 non-text contrast) */}
          <View style={styles.paginationRow} accessibilityRole="tablist">
            {slides.map((slide, idx) => {
              const isActive = idx === currentSlideIndex;
              return (
                <Pressable
                  key={slide.id}
                  onPress={() => handleJumpToSlide(idx)}
                  style={({ pressed, focused }: any) => [
                    styles.dotButton,
                    Platform.OS === 'web' && focused && styles.webFocusRing,
                    pressed && styles.buttonPressed,
                  ]}
                  accessibilityRole="tab"
                  accessibilityLabel={`Slide ${idx + 1} of ${slides.length}: ${slide.tag}`}
                  accessibilityState={{ selected: isActive }}>
                  <View
                    style={[
                      styles.dot,
                      isActive ? styles.dotActive : styles.dotInactive,
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>

          {/* Primary Action Button (Deep Obsidian CTA per design.md) */}
          <Pressable
            onPress={handleNext}
            style={({ pressed, focused }: any) => [
              styles.primaryButton,
              Platform.OS === 'web' && focused && styles.webFocusRing,
              pressed && styles.primaryButtonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={isLastSlide ? 'Create free account' : 'Next feature'}>
            <Text style={styles.primaryButtonText}>
              {isLastSlide ? 'Create free account' : 'Next feature'}
            </Text>
            {!isLastSlide ? (
              <ArrowRight size={18} color="#FFFFFF" strokeWidth={2.4} />
            ) : null}
          </Pressable>

          {/* Secondary Sign In Link */}
          <Pressable
            onPress={handleSignIn}
            style={({ pressed, focused }: any) => [
              styles.signInButton,
              Platform.OS === 'web' && focused && styles.webFocusRing,
              pressed && styles.buttonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Sign in with existing account">
            <Text style={styles.signInText}>
              Already have an account?{' '}
              <Text style={styles.signInTextBold}>Sign in</Text>
            </Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.light.card,
  },
  page: {
    flex: 1,
    width: '100%',
    backgroundColor: Colors.light.card,
    paddingHorizontal: 24,
    paddingVertical: 16,
    justifyContent: 'space-between',
  },
  pageDesktop: {
    paddingHorizontal: 36,
    paddingVertical: 28,
  },
  centerColumn: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    alignItems: 'center',
  },

  /* Header */
  header: {
    width: '100%',
    maxWidth: 840,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingBottom: 8,
  },
  headerDesktop: {
    paddingBottom: 12,
  },
  headerSideSlot: {
    width: 64,
    height: 44,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  headerSideRight: {
    alignItems: 'flex-end',
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.light.background,
    borderWidth: 1,
    borderColor: Colors.light.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } as any, default: {} }),
  },
  skipButton: {
    minWidth: 48,
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: Radius.full,
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } as any, default: {} }),
  },
  skipText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.light.textSecondary,
  },

  /* Content */
  scrollArea: {
    flex: 1,
    minHeight: 0,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  illustrationWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  textGroup: {
    width: '100%',
    alignItems: 'center',
  },
  kickerText: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.light.textSecondary,
    letterSpacing: 0.7,
    marginBottom: 8,
    fontVariant: ['tabular-nums'],
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.light.text,
    textAlign: 'center',
    letterSpacing: -0.4,
    lineHeight: 28,
    marginBottom: 8,
  },
  titleDesktop: {
    fontSize: 26,
    lineHeight: 32,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.light.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
    maxWidth: 400,
  },

  /* Footer */
  footer: {
    paddingTop: 12,
    paddingBottom: 4,
    alignItems: 'center',
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    marginBottom: 12,
  },
  dotButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.full,
    ...Platform.select({ web: { cursor: 'pointer' } as any, default: {} }),
  },
  dot: {
    height: 7,
    borderRadius: 3.5,
  },
  dotActive: {
    width: 22,
    backgroundColor: Colors.light.darkAnchor,
  },
  dotInactive: {
    width: 7,
    backgroundColor: Colors.light.borderStrong,
  },
  primaryButton: {
    width: '100%',
    minHeight: 52,
    backgroundColor: Colors.light.darkAnchor,
    borderRadius: Radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 8,
    ...Platform.select({ web: { cursor: 'pointer' } as any, default: {} }),
  },
  primaryButtonPressed: {
    opacity: 0.88,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  signInButton: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.full,
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({ web: { cursor: 'pointer' } as any, default: {} }),
  },
  buttonPressed: {
    opacity: 0.72,
  },
  signInText: {
    fontSize: 14,
    color: '#5A5D54',
  },
  signInTextBold: {
    fontWeight: '700',
    color: '#121212',
    textDecorationLine: 'underline',
  },
  webFocusRing: Platform.select({
    web: {
      outlineWidth: 2,
      outlineColor: '#121212',
      outlineStyle: 'solid',
      outlineOffset: 2,
    } as any,
    default: {},
  }),
});
