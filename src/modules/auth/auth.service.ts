import { Platform } from 'react-native';
import { apiClient } from '@/services/api/api-client';
import { ApiResponse } from '@/services/api/api.types';
import { mapAuthResult } from './auth.mapper';
import type {
  AuthSessionPayload,
  BackendAuthResultDto,
  GoogleAuthDto,
  LoginDto,
  RegisterDto,
} from './auth.types';

const MOCK_AUTH_PAYLOAD: AuthSessionPayload = {
  token: 'mock-bearer-token',
  user: {
    id: 'usr-1',
    name: 'Alex Vance',
    email: 'alex.vance@example.com',
    linkedProviders: ['google'],
  },
  subscription: {
    planSlug: 'free',
    planName: 'Free',
    status: 'active',
    maxContextTokens: 16000,
    currentPeriodStart: '2026-12-01T00:00:00Z',
    currentPeriodEnd: '2027-01-01T00:00:00Z',
  },
  wallet: {
    monthlyAllowanceMicroUsd: 0,
    topupBalanceMicroUsd: 0,
    reservedMicroUsd: 0,
    availableMicroUsd: 0,
    availableCredits: 0,
  },
};

export function resolveDeviceName(): string {
  switch (Platform.OS) {
    case 'ios':
      return 'Expo iOS';
    case 'android':
      return 'Expo Android';
    default:
      return 'Expo Web';
  }
}

export const authService = {
  register: async (dto: RegisterDto): Promise<ApiResponse<AuthSessionPayload>> => {
    if (apiClient.isAuthMockMode()) {
      await new Promise((r) => setTimeout(r, 120));
      return {
        success: true,
        status: 201,
        data: {
          ...MOCK_AUTH_PAYLOAD,
          user: {
            ...MOCK_AUTH_PAYLOAD.user,
            name: dto.name?.trim() || dto.email.split('@')[0] || 'JobHub User',
            email: dto.email.trim().toLowerCase(),
            linkedProviders: [],
          },
        },
      };
    }

    const res = await apiClient.post<BackendAuthResultDto>('/api/v1/auth/register', {
      name: dto.name?.trim() || undefined,
      email: dto.email.trim(),
      password: dto.password,
      device_name: dto.deviceName || resolveDeviceName(),
    });
    return {
      ...res,
      data: mapAuthResult(res.data),
    };
  },

  login: async (dto: LoginDto): Promise<ApiResponse<AuthSessionPayload>> => {
    if (apiClient.isAuthMockMode()) {
      await new Promise((r) => setTimeout(r, 120));
      return {
        success: true,
        status: 200,
        data: {
          ...MOCK_AUTH_PAYLOAD,
          user: {
            ...MOCK_AUTH_PAYLOAD.user,
            email: dto.email.trim().toLowerCase(),
          },
        },
      };
    }

    const res = await apiClient.post<BackendAuthResultDto>('/api/v1/auth/login', {
      email: dto.email.trim(),
      password: dto.password,
      device_name: dto.deviceName || resolveDeviceName(),
    });
    return {
      ...res,
      data: mapAuthResult(res.data),
    };
  },

  loginWithGoogle: async (dto: GoogleAuthDto): Promise<ApiResponse<AuthSessionPayload>> => {
    if (apiClient.isAuthMockMode()) {
      await new Promise((r) => setTimeout(r, 120));
      return {
        success: true,
        status: 200,
        data: MOCK_AUTH_PAYLOAD,
      };
    }

    const res = await apiClient.post<BackendAuthResultDto>('/api/v1/auth/google', {
      id_token: dto.idToken,
      code: dto.code,
      code_verifier: dto.codeVerifier,
      redirect_uri: dto.redirectUri,
      device_name: dto.deviceName || resolveDeviceName(),
    });
    return {
      ...res,
      data: mapAuthResult(res.data),
    };
  },

  getSession: async (options?: { timeoutMs?: number }): Promise<ApiResponse<AuthSessionPayload>> => {
    if (apiClient.isAuthMockMode()) {
      await new Promise((r) => setTimeout(r, 60));
      return {
        success: true,
        status: 200,
        data: MOCK_AUTH_PAYLOAD,
      };
    }

    const res = await apiClient.get<BackendAuthResultDto>('/api/v1/auth/session', options);
    return {
      ...res,
      data: mapAuthResult(res.data),
    };
  },

  logout: async (): Promise<void> => {
    if (apiClient.isAuthMockMode()) {
      return;
    }

    await apiClient.post<{ message: string }>('/api/v1/auth/logout');
  },

  logoutAll: async (): Promise<void> => {
    if (apiClient.isAuthMockMode()) {
      return;
    }

    await apiClient.post<{ message: string }>('/api/v1/auth/logout-all');
  },
};
