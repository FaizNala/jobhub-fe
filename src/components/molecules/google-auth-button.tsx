import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import * as Haptics from 'expo-haptics';
import Svg, { Path } from 'react-native-svg';
import { Colors, Radius } from '@/constants/theme';
import { Text } from '@/components/atoms/typography';
import { formatAuthErrorMessage, useAuthStore } from '@/modules/auth';

WebBrowser.maybeCompleteAuthSession();

interface GoogleAuthButtonProps {
  label?: string;
  disabled?: boolean;
  onSuccess: (isNewUser: boolean) => void;
  onError: (message: string) => void;
}

function getGoogleClientConfig() {
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() || undefined;
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() || undefined;
  const androidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim() || undefined;

  const isConfigured =
    Platform.OS === 'ios'
      ? Boolean(iosClientId)
      : Platform.OS === 'android'
        ? Boolean(androidClientId)
        : Boolean(webClientId);

  return { webClientId, iosClientId, androidClientId, isConfigured };
}

function GoogleMark() {
  return (
    <View accessibilityElementsHidden>
      <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
      />
      <Path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.105-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.225 1.16-3.25 0-6.01-2.19-6.995-5.14H1.01v3.14C3.02 21.14 7.21 24 12 24Z"
      />
      <Path
        fill="#FBBC05"
        d="M5.005 14.01c-.25-.73-.39-1.51-.39-2.31s.14-1.58.39-2.31V6.25H1.01C.37 7.53 0 8.97 0 11.7s.37 4.17 1.01 5.45l3.995-3.14Z"
      />
      <Path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.02 2.86 1.01 7.01l3.995 3.14C5.99 7.2 8.75 4.75 12 4.75Z"
      />
      </Svg>
    </View>
  );
}

function ConfiguredGoogleButton({
  label,
  disabled,
  webClientId,
  iosClientId,
  androidClientId,
  onSuccess,
  onError,
}: GoogleAuthButtonProps & {
  webClientId?: string;
  iosClientId?: string;
  androidClientId?: string;
}) {
  const isAuthLoading = useAuthStore((state) => state.isLoading);
  const loginWithGoogle = useAuthStore((state) => state.loginWithGoogle);
  const handledRef = useRef<unknown>(null);

  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId,
    iosClientId,
    androidClientId,
  });

  useEffect(() => {
    if (!response || handledRef.current === response) return;
    handledRef.current = response;

    if (response.type === 'error') {
      onError(
        formatAuthErrorMessage(
          response.error,
          "Google sign-in couldn't be completed. Please try again."
        )
      );
      return;
    }

    if (response.type !== 'success') return;

    const idToken = response.authentication?.idToken || response.params?.id_token;
    const code = response.params?.code;
    if (!idToken && !code) {
      onError('Google did not return a valid credential.');
      return;
    }

    let cancelled = false;
    loginWithGoogle({
      idToken,
      code,
      codeVerifier: request?.codeVerifier,
      redirectUri: request?.redirectUri,
    })
      .then(({ isNewUser }) => {
        if (cancelled) return;
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        onSuccess(isNewUser);
      })
      .catch((err) => {
        if (cancelled) return;
        onError(
          formatAuthErrorMessage(err, "Couldn't complete Google sign-in. Please try again.")
        );
      });

    return () => {
      cancelled = true;
    };
  }, [response, request, loginWithGoogle, onSuccess, onError]);

  const isBusy = Boolean(disabled || isAuthLoading || !request);

  return (
    <GoogleButtonFrame
      label={label}
      isBusy={isAuthLoading}
      disabled={isBusy}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        promptAsync().catch((err) => {
          onError(
            formatAuthErrorMessage(err, "Couldn't open Google sign-in. Please try again.")
          );
        });
      }}
    />
  );
}

function GoogleButtonFrame({
  label = 'Continue with Google',
  isBusy = false,
  disabled = false,
  onPress,
}: {
  label?: string;
  isBusy?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={(state) => [
        styles.button,
        disabled && styles.buttonDisabled,
        state.pressed && !disabled && styles.buttonPressed,
        Platform.OS === 'web' && (state as { focused?: boolean }).focused
          ? styles.webFocusRing
          : null,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: isBusy, disabled }}>
      {isBusy ? (
        <ActivityIndicator size="small" color={Colors.light.text} />
      ) : (
        <View style={styles.inner}>
          <GoogleMark />
          <Text style={styles.label}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function GoogleAuthButton(props: GoogleAuthButtonProps) {
  const cfg = getGoogleClientConfig();

  if (!cfg.isConfigured) {
    return (
      <GoogleButtonFrame
        label={props.label}
        disabled={props.disabled}
        onPress={() => {
          props.onError('Google sign-in is unavailable right now. Please sign in with email.');
        }}
      />
    );
  }

  return (
    <ConfiguredGoogleButton
      {...props}
      webClientId={cfg.webClientId}
      iosClientId={cfg.iosClientId}
      androidClientId={cfg.androidClientId}
    />
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: Colors.light.borderStrong,
    borderRadius: Radius.full,
    paddingHorizontal: 18,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  buttonDisabled: {
    opacity: 0.6,
    ...(Platform.OS === 'web' ? ({ cursor: 'not-allowed' } as any) : null),
  },
  buttonPressed: {
    backgroundColor: '#F4F6F0',
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  label: {
    fontSize: 14.5,
    fontWeight: '700',
    color: Colors.light.text,
  },
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: Colors.light.darkAnchor,
    outlineOffset: 2,
  } as any,
});
