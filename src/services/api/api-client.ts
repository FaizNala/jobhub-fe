import { fetch as expoFetch } from 'expo/fetch';
import { ApiResponse, RequestOptions } from './api.types';
import { ApiRequestError, formatNetworkError, isAbortError } from './api-utils';

export {
  ApiRequestError,
  camelize,
  extractApiErrorMessage,
  formatNetworkError,
  isAbortError,
  parseApiTimestamp,
  pickOption,
  snakize,
  toNumericApiId,
} from './api-utils';

function resolveDefaultBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
  const raw = configured && configured.length > 0 ? configured : 'http://localhost:8000';
  return raw.replace(/\/+$/, '');
}

class ApiGatewayClient {
  private baseUrl: string = resolveDefaultBaseUrl();
  private authToken: string | null = null;
  private isMockMode: boolean = process.env.EXPO_PUBLIC_MOCK_MODE === 'true';
  private isAuthMock: boolean =
    process.env.EXPO_PUBLIC_MOCK_AUTH === 'true' || process.env.EXPO_PUBLIC_MOCK_MODE === 'all';
  private isHunterMock: boolean = process.env.EXPO_PUBLIC_MOCK_HUNTER !== 'false';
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

  public isHunterMockMode(): boolean {
    return this.isHunterMock;
  }

  public setUnauthorizedHandler(handler: (() => void) | null) {
    this.unauthorizedHandler = handler;
  }

  public notifyUnauthorized() {
    if (this.authToken) {
      this.unauthorizedHandler?.();
    }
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

  private getHeaders(
    customHeaders?: Record<string, string>,
    isFormData = false
  ): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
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
    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
    const externalSignal = options?.signal;
    const onExternalAbort = () => controller?.abort(externalSignal?.reason);

    if (controller && externalSignal) {
      if (externalSignal.aborted) {
        controller.abort(externalSignal.reason);
      } else {
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }

    let timedOut = false;
    const timer =
      controller && timeoutMs > 0
        ? setTimeout(() => {
            timedOut = true;
            controller.abort();
          }, timeoutMs)
        : undefined;

    try {
      const response = await expoFetch(url, {
        method,
        headers: this.getHeaders(options?.headers, isFormData),
        body: isFormData ? (body as FormData) : body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller?.signal,
      });

      return await this.handleResponse<T>(response);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        throw err;
      }
      if (!timedOut && (externalSignal?.aborted || isAbortError(err))) {
        throw err;
      }
      throw formatNetworkError(err, { baseUrl: this.baseUrl, timedOut });
    } finally {
      if (timer) clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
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

  public postForm<T>(
    endpoint: string,
    formData: FormData,
    options?: RequestOptions
  ): Promise<ApiResponse<T>> {
    return this.request<T>('POST', endpoint, formData, options);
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
