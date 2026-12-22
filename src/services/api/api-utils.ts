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

export function parseApiTimestamp(value?: string | number | null): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) {
      return parsed;
    }
  }
  return Date.now();
}

export function toNumericApiId(id: string | number): number {
  const numericId = Number.parseInt(String(id), 10);
  return Number.isFinite(numericId) && numericId > 0 ? numericId : 0;
}

export function pickOption<T extends string>(
  value: unknown,
  allowed: ReadonlySet<T>,
  fallback: T
): T {
  return typeof value === 'string' && allowed.has(value as T) ? (value as T) : fallback;
}

const toCamelKey = (key: string) =>
  key.replace(/_([a-z0-9])/g, (_, ch: string) => ch.toUpperCase());

const toSnakeKey = (key: string) =>
  key.replace(/[A-Z]/g, (ch) => `_${ch.toLowerCase()}`);

export function camelize<T = unknown>(input: unknown): T {
  if (Array.isArray(input)) {
    return input.map((item) => camelize(item)) as T;
  }
  if (input && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(input)) {
      if (val !== null && val !== undefined) {
        out[toCamelKey(key)] = camelize(val);
      }
    }
    return out as T;
  }
  return input as T;
}

export function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') {
    return false;
  }
  const record = err as { name?: unknown };
  return record.name === 'AbortError' || record.name === 'DOMException';
}

export function formatNetworkError(
  err: unknown,
  options: { baseUrl: string; timedOut: boolean }
): ApiRequestError {
  if (options.timedOut) {
    return new ApiRequestError(
      0,
      `Request timed out reaching ${options.baseUrl}. Make sure jobhub-api is running and reachable.`
    );
  }

  const detail =
    err instanceof Error && err.message.trim().length > 0 ? ` (${err.message.trim()})` : '';

  return new ApiRequestError(
    0,
    `Cannot connect to backend at ${options.baseUrl}${detail}. Verify jobhub-api is running on SERVER_HOST=0.0.0.0 and Tailscale is connected.`
  );
}

export function snakize(input: unknown): unknown {
  if (Array.isArray(input)) {
    return input.map((item) => snakize(item));
  }
  if (input && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(input)) {
      if (val !== undefined) {
        out[toSnakeKey(key)] = snakize(val);
      }
    }
    return out;
  }
  return input;
}

/**
 * Generates a UUID v4 idempotency key safe on non-secure HTTP origins (e.g. LAN/Tailscale IP).
 */
export function createIdempotencyKey(): string {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === 'function') {
    return c.randomUUID();
  }
  if (typeof c?.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    c.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
