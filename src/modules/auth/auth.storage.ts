import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const AUTH_TOKEN_KEY = 'jobhub_auth_token';

function canUseWebStorage(): boolean {
  return typeof window !== 'undefined';
}

export async function getStoredAuthToken(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      if (!canUseWebStorage()) return null;
      return await AsyncStorage.getItem(AUTH_TOKEN_KEY);
    }
    return await SecureStore.getItemAsync(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setStoredAuthToken(token: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (!canUseWebStorage()) return;
      await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
      return;
    }
    await SecureStore.setItemAsync(AUTH_TOKEN_KEY, token);
  } catch {
    // Keep token in memory if secure storage is unavailable in restricted contexts
  }
}

export async function clearStoredAuthToken(): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (!canUseWebStorage()) return;
      await AsyncStorage.removeItem(AUTH_TOKEN_KEY);
      return;
    }
    await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
  } catch {
    // Ignore storage cleanup errors on sign-out
  }
}
