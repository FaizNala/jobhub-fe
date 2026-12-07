import { ApiResponse, RequestOptions } from './api.types';

export class ApiRequestError extends Error {
  public readonly status: number;
  public readonly errors?: Record<string, string[]>;
  public readonly data: unknown;

  constructor(
    status: number,
    message: string,
    data?: unknown,
    errors?: Record<string, string[]>
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.errors = errors;
    this.data = data;
  }
}

export function extractApiErrorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  if (!err || typeof err !== 'object') {
    return fallback;
  }

  const record = err as {
    message?: unknown;
    errors?: Record<string, string[]>;
    data?: { errors?: Record<string, string[]> };
  };
  const fieldErrors = record.errors ?? record.data?.errors;
  if (fieldErrors) {
    for (const messages of Object.values(fieldErrors)) {
      if (Array.isArray(messages) && messages[0]) {
        return messages[0];
      }
    }
  }

  if (typeof record.message === 'string' && record.message.trim().length > 0) {
    return record.message;
  }

  return fallback;
}

function resolveDefaultBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  const raw = configured && configured.length > 0 ? configured : 'http://localhost:8000';
  return raw.replace(/\/+$/, '');
}

class ApiGatewayClient {
  private baseUrl: string = resolveDefaultBaseUrl();
  private authToken: string | null = null;
  private isMockMode: boolean = process.env.EXPO_PUBLIC_MOCK_MODE !== 'false';
  private isAuthMock: boolean =
    process.env.EXPO_PUBLIC_MOCK_AUTH === 'true' || process.env.EXPO_PUBLIC_MOCK_MODE === 'all';
  private unauthorizedHandler: (() => void) | null = null;

  public setBaseUrl(url: string) {
    this.baseUrl = url.replace(/\/+$/, '');
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  public setAuthToken(token: string | null) {
    this.authToken = token;
  }

  public getAuthToken(): string | null {
    return this.authToken;
  }

  public setMockMode(enabled: boolean) {
    this.isMockMode = enabled;
  }

  public getMockMode(): boolean {
    return this.isMockMode;
  }

  public isAuthMockMode(): boolean {
    return this.isAuthMock;
  }

  public setAuthMockMode(enabled: boolean) {
    this.isAuthMock = enabled;
  }

  public setUnauthorizedHandler(handler: (() => void) | null) {
    this.unauthorizedHandler = handler;
  }

  private buildUrl(
    endpoint: string,
    params?: Record<string, string | number | boolean | undefined>
  ): string {
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const url = new URL(`${this.baseUrl}${cleanEndpoint}`);

    if (params) {
      Object.entries(params).forEach(([key, val]) => {
        if (val !== undefined && val !== null) {
          url.searchParams.append(key, String(val));
        }
      });
    }

    return url.toString();
  }

  private getHeaders(customHeaders?: Record<string, string>): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...customHeaders,
    };

    if (this.authToken) {
      headers.Authorization = `Bearer ${this.authToken}`;
    }

    return headers;
  }

  private async request<T>(
    method: string,
    endpoint: string,
    body?: unknown,
    options?: RequestOptions
  ): Promise<ApiResponse<T>> {
    const url = this.buildUrl(endpoint, options?.params);
    const timeoutMs = options?.timeoutMs ?? 15000;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
    const timer =
      controller && timeoutMs > 0
        ? setTimeout(() => controller.abort(), timeoutMs)
        : undefined;

    try {
      const response = await fetch(url, {
        method,
        headers: this.getHeaders(options?.headers),
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller?.signal,
      });

      return await this.handleResponse<T>(response);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  public get<T>(endpoint: string, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>('GET', endpoint, undefined, options);
  }

  public post<T, B = unknown>(
    endpoint: string,
    body?: B,
    options?: RequestOptions
  ): Promise<ApiResponse<T>> {
    return this.request<T>('POST', endpoint, body, options);
  }

  public put<T, B = unknown>(
    endpoint: string,
    body?: B,
    options?: RequestOptions
  ): Promise<ApiResponse<T>> {
    return this.request<T>('PUT', endpoint, body, options);
  }

  public patch<T, B = unknown>(
    endpoint: string,
    body?: B,
    options?: RequestOptions
  ): Promise<ApiResponse<T>> {
    return this.request<T>('PATCH', endpoint, body, options);
  }

  public delete<T>(endpoint: string, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>('DELETE', endpoint, undefined, options);
  }

  private async handleResponse<T>(response: Response): Promise<ApiResponse<T>> {
    const contentType = response.headers.get('content-type');
    const isJson = contentType && contentType.includes('application/json');
    const payload = isJson ? await response.json() : null;

    if (!response.ok) {
      if (response.status === 401 && this.authToken) {
        this.unauthorizedHandler?.();
      }
      const errors =
        payload && typeof payload === 'object' && payload.errors && typeof payload.errors === 'object'
          ? (payload.errors as Record<string, string[]>)
          : undefined;
      const message = payload?.message || response.statusText || 'API request failed';
      throw new ApiRequestError(response.status, message, payload, errors);
    }

    return {
      success: true,
      status: response.status,
      data: (payload?.data !== undefined ? payload.data : payload) as T,
      message: payload?.message,
    };
  }
}

export const apiClient = new ApiGatewayClient();
