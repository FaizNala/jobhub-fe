import { describe, expect, it } from 'bun:test';
import { createIdempotencyKey, formatNetworkError, isAbortError } from './api-utils';

describe('formatNetworkError', () => {
  it('returns calm user-safe copy when transport connection fails', () => {
    const formatted = formatNetworkError(new TypeError('Failed to connect to 100.65.214.20:8000'), {
      baseUrl: 'http://100.65.214.20:8000',
      timedOut: false,
    });

    expect(formatted.status).toBe(0);
    expect(formatted.message.includes('Tailscale')).toBe(false);
    expect(formatted.message.includes('jobhub-api')).toBe(false);
    expect(formatted.message.toLowerCase().includes('connection')).toBe(true);
  });

  it('returns calm user-safe copy in timeout errors', () => {
    const formatted = formatNetworkError(new Error('Aborted'), {
      baseUrl: 'http://100.65.214.20:8000',
      timedOut: true,
    });

    expect(formatted.status).toBe(0);
    expect(formatted.message.toLowerCase().includes('timed out')).toBe(true);
    expect(formatted.message.includes('jobhub-api')).toBe(false);
  });

  it('detects AbortError safely', () => {
    const err = new Error('The operation was aborted.');
    err.name = 'AbortError';
    expect(isAbortError(err)).toBe(true);
    expect(isAbortError(new Error('Other'))).toBe(false);
  });

  it('generates UUID v4 idempotency keys even when randomUUID is missing on plain HTTP', () => {
    const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    const originalCrypto = globalThis.crypto;
    try {
      Object.defineProperty(globalThis, 'crypto', {
        configurable: true,
        value: {
          getRandomValues: (arr: Uint8Array<ArrayBuffer>) => originalCrypto.getRandomValues(arr),
        },
      });
      const k1 = createIdempotencyKey();
      const k2 = createIdempotencyKey();
      expect(uuidV4.test(k1)).toBe(true);
      expect(uuidV4.test(k2)).toBe(true);
      expect(k1 === k2).toBe(false);
    } finally {
      Object.defineProperty(globalThis, 'crypto', {
        configurable: true,
        value: originalCrypto,
      });
    }
  });
});
