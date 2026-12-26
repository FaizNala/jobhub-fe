import { create } from 'zustand';
import { apiClient, ApiRequestError } from '@/services/api/api-client';
import { queryClient } from '@/services/api/query-client';
import { ApiResponse } from '@/services/api/api.types';
import { useVacanciesStore } from '@/modules/vacancies/vacancies.store';
import { usePipelineStore } from '@/modules/pipeline/pipeline.store';
import { useOnboardingStore } from '@/modules/onboarding/onboarding.store';
import { formatAuthErrorMessage } from './auth.mapper';
import { authService } from './auth.service';
import {
  clearStoredAuthToken,
  getStoredAuthToken,
  setStoredAuthToken,
} from './auth.storage';
import type {
  AuthSessionPayload,
  AuthUser,
  GoogleAuthDto,
  LoginDto,
  RegisterDto,
  SubscriptionView,
  WalletView,
} from './auth.types';

export interface AuthState {
  user: AuthUser | null;
  subscription: SubscriptionView | null;
  wallet: WalletView | null;
  token: string | null;
  isHydrated: boolean;
  isLoading: boolean;
  needsProfileSetup: boolean;
  error: string | null;

  hydrate: () => Promise<void>;
  register: (dto: RegisterDto) => Promise<AuthSessionPayload>;
  login: (dto: LoginDto) => Promise<AuthSessionPayload>;
  loginWithGoogle: (
    dto: GoogleAuthDto
  ) => Promise<{ payload: AuthSessionPayload; isNewUser: boolean }>;
  refreshSession: () => Promise<AuthSessionPayload | null>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  clearSession: () => Promise<void>;
  clearProfileSetupNeeded: () => void;
  clearError: () => void;
}

function resetDomainStores() {
  useVacanciesStore.getState().reset();
  usePipelineStore.getState().reset();
  useOnboardingStore.getState().resetCandidateDraft();
  queryClient.clear();
}

function applySessionPayload(payload: AuthSessionPayload, existingToken: string | null) {
  const nextToken = payload.token ?? existingToken;
  if (nextToken) {
    apiClient.setAuthToken(nextToken);
  }
  return {
    user: payload.user,
    subscription: payload.subscription ?? null,
    wallet: payload.wallet ?? null,
    token: nextToken,
    error: null,
  };
}

export const useAuthStore = create<AuthState>((set, get) => {
  async function authenticate(
    request: () => Promise<ApiResponse<AuthSessionPayload>>,
    fallbackError: string,
    needsSetup: (res: ApiResponse<AuthSessionPayload>) => boolean
  ): Promise<ApiResponse<AuthSessionPayload>> {
    set({ isLoading: true, error: null });
    try {
      const res = await request();
      const shouldSetup = needsSetup(res);
      resetDomainStores();
      useOnboardingStore.getState().completeWalkthrough();
      if (shouldSetup && res.data.user?.id) {
        useOnboardingStore.getState().markProfileSetupPending(res.data.user.id);
      } else {
        useOnboardingStore.getState().clearProfileSetupPending();
      }
      if (res.data.token) {
        await setStoredAuthToken(res.data.token);
      }
      set({
        ...applySessionPayload(res.data, get().token),
        needsProfileSetup: shouldSetup,
        isHydrated: true,
        isLoading: false,
      });
      return res;
    } catch (err) {
      set({ isLoading: false, error: formatAuthErrorMessage(err, fallbackError) });
      throw err;
    }
  }

  async function endSession(revokeAll: boolean): Promise<void> {
    set({ isLoading: true, error: null });
    try {
      if (get().token) {
        if (revokeAll) {
          await authService.logoutAll();
        } else {
          await authService.logout();
        }
      }
    } finally {
      await clearStoredAuthToken();
      apiClient.setAuthToken(null);
      resetDomainStores();
      set({
        user: null,
        subscription: null,
        wallet: null,
        token: null,
        needsProfileSetup: false,
        isHydrated: true,
        isLoading: false,
      });
    }
  }

  return {
    user: null,
    subscription: null,
    wallet: null,
    token: null,
    isHydrated: false,
    isLoading: false,
    needsProfileSetup: false,
    error: null,

    hydrate: async () => {
      if (get().isHydrated) return;

      set({ isLoading: true, error: null });
      try {
        const storedToken = await getStoredAuthToken();
        if (!storedToken && !apiClient.isAuthMockMode()) {
          set({ isHydrated: true, isLoading: false });
          return;
        }

        if (storedToken) {
          apiClient.setAuthToken(storedToken);
        }

        const res = await authService.getSession({ timeoutMs: 4000 });
        const pendingUserId = useOnboardingStore.getState().pendingProfileSetupUserId;
        set({
          ...applySessionPayload(res.data, storedToken),
          needsProfileSetup: Boolean(
            res.data.user?.id && pendingUserId && pendingUserId === res.data.user.id
          ),
          isHydrated: true,
          isLoading: false,
        });
      } catch (err) {
        if (err instanceof ApiRequestError && err.status === 401) {
          await clearStoredAuthToken();
          apiClient.setAuthToken(null);
        }
        set({
          user: null,
          subscription: null,
          wallet: null,
          token: null,
          isHydrated: true,
          isLoading: false,
        });
      }
    },

    register: async (dto) => {
      const res = await authenticate(
        () => authService.register(dto),
        'Unable to create your account.',
        () => true
      );
      return res.data;
    },

    login: async (dto) => {
      const res = await authenticate(
        () => authService.login(dto),
        'Unable to sign in.',
        () => false
      );
      return res.data;
    },

    loginWithGoogle: async (dto) => {
      const res = await authenticate(
        () => authService.loginWithGoogle(dto),
        'Google authentication failed.',
        (r) => r.status === 201
      );
      return {
        payload: res.data,
        isNewUser: res.status === 201,
      };
    },

    refreshSession: async () => {
      if (!get().token && !apiClient.isAuthMockMode()) {
        return null;
      }

      set({ isLoading: true, error: null });
      try {
        const res = await authService.getSession();
        set({
          ...applySessionPayload(res.data, get().token),
          isHydrated: true,
          isLoading: false,
        });
        return res.data;
      } catch (err) {
        set({
          isLoading: false,
          error: formatAuthErrorMessage(err, 'Unable to refresh your session.'),
        });
        return null;
      }
    },

    logout: () => endSession(false),

    logoutAll: () => endSession(true),

    clearSession: async () => {
      await clearStoredAuthToken();
      apiClient.setAuthToken(null);
      resetDomainStores();
      set({
        user: null,
        subscription: null,
        wallet: null,
        token: null,
        needsProfileSetup: false,
        isHydrated: true,
        isLoading: false,
      });
    },

    clearProfileSetupNeeded: () => {
      useOnboardingStore.getState().clearProfileSetupPending();
      set({ needsProfileSetup: false });
    },

    clearError: () => set({ error: null }),
  };
});
