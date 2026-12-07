export type OAuthProvider = 'google';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  emailVerifiedAt?: string;
  linkedProviders: string[];
}

export interface SubscriptionView {
  planSlug: string;
  planName: string;
  status: string;
  maxContextTokens: number;
  currentPeriodStart: string;
  currentPeriodEnd: string;
}

export interface WalletView {
  monthlyAllowanceMicroUsd: number;
  topupBalanceMicroUsd: number;
  reservedMicroUsd: number;
  availableMicroUsd: number;
  availableCredits: number;
}

export interface AuthSessionPayload {
  token?: string;
  user: AuthUser;
  subscription?: SubscriptionView;
  wallet?: WalletView;
}

export interface RegisterDto {
  name?: string;
  email: string;
  password: string;
  deviceName?: string;
}

export interface LoginDto {
  email: string;
  password: string;
  deviceName?: string;
}

export interface GoogleAuthDto {
  idToken?: string;
  code?: string;
  codeVerifier?: string;
  redirectUri?: string;
  deviceName?: string;
}

export interface BackendUserDto {
  id: number | string;
  name: string;
  email: string;
  avatar_url?: string | null;
  email_verified_at?: string | null;
  linked_providers?: string[] | null;
}

export interface BackendSubscriptionDto {
  plan_slug: string;
  plan_name: string;
  status: string;
  max_context_tokens: number;
  current_period_start: string;
  current_period_end: string;
}

export interface BackendWalletDto {
  monthly_allowance_micro_usd: number;
  topup_balance_micro_usd: number;
  reserved_micro_usd: number;
  available_micro_usd: number;
  available_credits: number;
}

export interface BackendAuthResultDto {
  token?: string;
  user: BackendUserDto;
  subscription?: BackendSubscriptionDto | null;
  wallet?: BackendWalletDto | null;
}
