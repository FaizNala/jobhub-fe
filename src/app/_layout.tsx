import { useEffect, useState } from 'react';
import { DefaultTheme, ThemeProvider, usePathname, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_400Regular_Italic,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  Inter_900Black,
} from '@expo-google-fonts/inter';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { QueryClientProvider } from '@tanstack/react-query';
import { View, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { DesktopSidebar } from '@/components/organisms/desktop-sidebar';
import { FloatingDock } from '@/components/organisms/floating-dock';
import { Colors } from '@/constants/theme';
import { useResponsive } from '@/hooks/use-responsive';
import { NetworkListener } from '@/modules/network';
import { NetworkErrorModal, OfflineAmbientBanner } from '@/components/organisms/network-error-modal';
import { InteractiveSplashScreen } from '@/components/organisms/interactive-splash-screen';
import { HYDRATION_FAILSAFE_MS, useOnboardingStore } from '@/modules/onboarding';
import { useAuth, useAuthStore } from '@/modules/auth';
import { apiClient } from '@/services/api/api-client';
import { queryClient } from '@/services/api/query-client';
import { IntegrationsProvider } from '@/contexts/IntegrationsContext';

SplashScreen.preventAutoHideAsync().catch(() => {});

const DOCK_EXCLUDED_ROUTES = [
  '/login',
  '/register',
  '/auth',
  '/onboarding',
  '/setup-profile',
  '/integrations',
  '/billing',
] as const;

const SIDEBAR_EXCLUDED_ROUTES = [
  '/login',
  '/register',
  '/auth',
  '/onboarding',
  '/setup-profile',
] as const;

export default function RootLayout() {
  const pathname = usePathname();
  const { showSidebar } = useResponsive();

  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_400Regular_Italic,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    Inter_900Black,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  const areFontsReady = fontsLoaded || Boolean(fontError);

  const isHydrated = useOnboardingStore((state) => state.isHydrated);
  const hasCompletedWalkthrough = useOnboardingStore((state) => state.hasCompletedWalkthrough);
  const setHydrated = useOnboardingStore((state) => state.setHydrated);
  const { isAuthenticated, isHydrated: isAuthHydrated, needsProfileSetup } = useAuth();
  const isBootReady = isHydrated && isAuthHydrated;

  const [isSplashActive, setIsSplashActive] = useState(true);

  const isExcludedFromDock = DOCK_EXCLUDED_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
  const isExcludedFromSidebar = SIDEBAR_EXCLUDED_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
  const showDesktopSidebar =
    showSidebar && !isExcludedFromSidebar && isBootReady && isAuthenticated;
  const showMobileDock =
    !showSidebar && !isExcludedFromDock && isBootReady && isAuthenticated;

  // 1. Hide native OS splash screen once fonts are loaded (or failed) and root layout renders
  useEffect(() => {
    if (areFontsReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [areFontsReady]);

  // 2. Track Zustand store hydration state with a failsafe timeout so UI never deadlocks
  useEffect(() => {
    let settled = useOnboardingStore.persist.hasHydrated();
    if (settled) {
      setHydrated(true);
      return;
    }

    const failsafeTimer = setTimeout(() => {
      if (!settled) {
        settled = true;
        setHydrated(true);
      }
    }, HYDRATION_FAILSAFE_MS);

    const unsub = useOnboardingStore.persist.onFinishHydration(() => {
      settled = true;
      clearTimeout(failsafeTimer);
      setHydrated(true);
    });
    return () => {
      clearTimeout(failsafeTimer);
      unsub();
    };
  }, [setHydrated]);

  // 3. Hydrate bearer token session and clear state if API rejects it as 401
  useEffect(() => {
    apiClient.setUnauthorizedHandler(() => {
      useAuthStore.getState().clearSession().catch(() => {});
    });
    useAuthStore.getState().hydrate().catch(() => {});
    return () => {
      apiClient.setUnauthorizedHandler(null);
    };
  }, []);

  return (
    <GestureHandlerRootView style={styles.gestureRoot}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider value={DefaultTheme}>
        <IntegrationsProvider>
          <View style={styles.rootContainer}>
            <NetworkListener />
            <OfflineAmbientBanner />
            <View style={[styles.shellBody, showDesktopSidebar && styles.shellBodyDesktop]}>
              {showDesktopSidebar ? <DesktopSidebar /> : null}
              <View style={styles.mainStage}>
                <Stack
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: Colors.light.background },
                    animation: 'none',
                  }}>
                  <Stack.Protected
                    guard={!isBootReady || !hasCompletedWalkthrough}
                    redirectTo={isAuthenticated ? 'index' : 'login'}>
                    <Stack.Screen name="onboarding" />
                  </Stack.Protected>

                  <Stack.Protected
                    guard={!isBootReady || !isAuthenticated}
                    redirectTo={needsProfileSetup ? 'setup-profile' : 'index'}>
                    <Stack.Screen name="login" />
                    <Stack.Screen name="register" />
                    <Stack.Screen name="auth" />
                  </Stack.Protected>

                  <Stack.Protected
                    guard={!isBootReady || isAuthenticated}
                    redirectTo={hasCompletedWalkthrough ? 'login' : 'onboarding'}>
                    <Stack.Screen name="index" />
                    <Stack.Screen name="jobs" />
                    <Stack.Screen name="agent" />
                    <Stack.Screen name="cv" />
                    <Stack.Screen name="profile" />
                    <Stack.Screen name="integrations" />
                    <Stack.Screen name="billing" />
                    <Stack.Screen name="explore" />
                    <Stack.Screen name="setup-profile" />
                  </Stack.Protected>
                </Stack>
              </View>
            </View>
            {showMobileDock && <FloatingDock />}
            <NetworkErrorModal />

            {/* Minimalist Splash Screen with Zero-Flicker Gatekeeper */}
            {isSplashActive && (
              <InteractiveSplashScreen
                isReady={isHydrated && isAuthHydrated && areFontsReady}
                onFinish={() => setIsSplashActive(false)}
              />
            )}
          </View>
        </IntegrationsProvider>
      </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  gestureRoot: {
    flex: 1,
  },
  rootContainer: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  shellBody: {
    flex: 1,
    minHeight: 0,
  },
  shellBodyDesktop: {
    flexDirection: 'row',
  },
  mainStage: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
  },
});
