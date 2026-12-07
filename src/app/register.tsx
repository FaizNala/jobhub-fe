import React, { ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Eye, EyeOff } from 'lucide-react-native';
import { Colors, Radius } from '@/constants/theme';
import { Text, TextInput } from '@/components/atoms/typography';
import { AuthLayout } from '@/components/templates/auth-layout';
import { GoogleAuthButton } from '@/components/molecules/google-auth-button';
import { useAuth } from '@/modules/auth';
import { extractApiErrorMessage } from '@/services/api/api-client';

export default function RegisterScreen() {
  const { register, isLoading } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const emailInputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const handleSubmit = async () => {
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMessage('Please enter both email and password.');
      return;
    }
    if (!trimmedEmail.includes('@') || !trimmedEmail.includes('.')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters.');
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setErrorMessage(null);

    try {
      await register({
        name: trimmedName || undefined,
        email: trimmedEmail,
        password,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.replace('/setup-profile');
    } catch (err) {
      setErrorMessage(extractApiErrorMessage(err, 'Unable to create account right now.'));
    }
  };

  const handleGoToLogin = () => {
    Haptics.selectionAsync().catch(() => {});
    router.replace('/login');
  };

  return (
    <AuthLayout
      title="Create account"
      subtitle="Get started with clean, noise-free professional job hunting."
      errorMessage={errorMessage}
      socialAuth={
        <GoogleAuthButton
          disabled={isLoading}
          onSuccess={(isNewUser) => router.replace(isNewUser ? '/setup-profile' : '/')}
          onError={(msg) => setErrorMessage(msg)}
        />
      }
      switcherText="Already have an account?"
      switcherActionLabel="Sign in"
      onSwitcherPress={handleGoToLogin}>
      <View style={styles.fields}>
        <View style={styles.field}>
          <Text style={styles.label}>Full name (optional)</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={text => {
              setName(text);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="Alex Vance"
            placeholderTextColor="#5A5D54"
            autoCapitalize="words"
            returnKeyType="next"
            onSubmitEditing={() => emailInputRef.current?.focus()}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Email address</Text>
          <TextInput
            ref={emailInputRef}
            style={styles.input}
            value={email}
            onChangeText={text => {
              setEmail(text);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="you@example.com"
            placeholderTextColor="#5A5D54"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
            onSubmitEditing={() => passwordInputRef.current?.focus()}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Password</Text>
          <View style={styles.passwordWrapper}>
            <TextInput
              ref={passwordInputRef}
              style={styles.passwordInput}
              value={password}
              onChangeText={text => {
                setPassword(text);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="Create password"
              placeholderTextColor="#5A5D54"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={handleSubmit}
            />
            <Pressable
              onPress={() => setShowPassword(prev => !prev)}
              style={state => [
                styles.eyeButton,
                state.pressed && styles.pressedFade,
                Platform.OS === 'web' && (state as { focused?: boolean }).focused
                  ? styles.webFocusRing
                  : null,
              ]}
              accessibilityRole="button"
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}>
              {showPassword ? (
                <EyeOff size={18} color="#5A5D54" />
              ) : (
                <Eye size={18} color="#5A5D54" />
              )}
            </Pressable>
          </View>
        </View>

        <Pressable
          onPress={handleSubmit}
          disabled={isLoading}
          style={state => [
            styles.submitButton,
            isLoading && styles.disabledButton,
            state.pressed && !isLoading && styles.pressedFade,
            Platform.OS === 'web' && (state as { focused?: boolean }).focused
              ? styles.webFocusRing
              : null,
          ]}
          accessibilityRole="button"
          accessibilityState={{ busy: isLoading, disabled: isLoading }}
          accessibilityLabel="Sign up">
          {isLoading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.submitButtonText}>Create account</Text>
          )}
        </Pressable>
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  fields: {
    gap: 15,
    marginTop: 4,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.light.text,
  },
  input: {
    minHeight: 46,
    backgroundColor: '#F9FAF7',
    borderWidth: 1.5,
    borderColor: Colors.light.borderStrong,
    borderRadius: Radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: Colors.light.text,
  },
  passwordWrapper: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAF7',
    borderWidth: 1.5,
    borderColor: Colors.light.borderStrong,
    borderRadius: Radius.sm,
    paddingLeft: 14,
    paddingRight: 4,
  },
  passwordInput: {
    flex: 1,
    minHeight: 44,
    paddingVertical: 10,
    fontSize: 15,
    color: Colors.light.text,
  },
  eyeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  submitButton: {
    minHeight: 50,
    backgroundColor: Colors.light.darkAnchor,
    borderRadius: Radius.full,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    ...(Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null),
  },
  disabledButton: {
    opacity: 0.65,
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  pressedFade: {
    opacity: 0.8,
  },
  webFocusRing: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: '#121212',
    outlineOffset: 2,
  } as any,
});
