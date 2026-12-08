import { apiClient } from '@/services/api/api-client';
import { ApiResponse } from '@/services/api/api.types';
import {
  mapApiLedgerEntry,
  mapApiPaymentTransaction,
  mapApiPlan,
  mapApiTopupPackage,
  mapApiWalletSnapshot,
  mapCheckoutDtoToPayload,
} from './billing.mapper';
import type {
  BillingPlan,
  CreateCheckoutDto,
  CreditLedgerEntry,
  PaymentTransaction,
  TopupPackage,
  WalletSnapshot,
} from './billing.types';

export const billingService = {
  getPlans: async (signal?: AbortSignal): Promise<ApiResponse<BillingPlan[]>> => {
    const response = await apiClient.get<Record<string, unknown>[]>('/api/v1/billing/plans', {
      signal,
    });
    return {
      ...response,
      data: Array.isArray(response.data) ? response.data.map(mapApiPlan) : [],
    };
  },

  getPackages: async (signal?: AbortSignal): Promise<ApiResponse<TopupPackage[]>> => {
    const response = await apiClient.get<Record<string, unknown>[]>('/api/v1/billing/packages', {
      signal,
    });
    return {
      ...response,
      data: Array.isArray(response.data) ? response.data.map(mapApiTopupPackage) : [],
    };
  },

  getWallet: async (signal?: AbortSignal): Promise<ApiResponse<WalletSnapshot>> => {
    const response = await apiClient.get<Record<string, unknown>>('/api/v1/billing/wallet', {
      signal,
    });
    return {
      ...response,
      data: mapApiWalletSnapshot(response.data ?? {}),
    };
  },

  getLedger: async (limit = 50, signal?: AbortSignal): Promise<ApiResponse<CreditLedgerEntry[]>> => {
    const response = await apiClient.get<Record<string, unknown>[]>('/api/v1/billing/ledger', {
      signal,
      params: { limit },
    });
    return {
      ...response,
      data: Array.isArray(response.data) ? response.data.map(mapApiLedgerEntry) : [],
    };
  },

  createCheckout: async (dto: CreateCheckoutDto): Promise<ApiResponse<PaymentTransaction>> => {
    const response = await apiClient.post<Record<string, unknown>, Record<string, unknown>>(
      '/api/v1/billing/checkout',
      mapCheckoutDtoToPayload(dto)
    );
    return {
      ...response,
      data: mapApiPaymentTransaction(response.data),
    };
  },
};
