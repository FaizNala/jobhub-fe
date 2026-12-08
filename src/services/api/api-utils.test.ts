import { describe, expect, it } from 'bun:test';
import { formatNetworkError, isAbortError } from './api-utils';

describe('formatNetworkError', () => {
  it('includes active baseUrl when transport connection fails', () => {
    const formatted = formatNetworkError(new TypeError('Failed to connect to 100.65.214.20:8000'), {
      baseUrl: 'http://100.65.214.20:8000',
      timedOut: false,
    });

    expect(formatted.status).toBe(0);
    expect(formatted.message.includes('http://100.65.214.20:8000')).toBe(true);
    expect(formatted.message.includes('Failed to connect to 100.65.214.20:8000')).toBe(true);
  });

  it('includes active baseUrl in timeout errors', () => {
    const formatted = formatNetworkError(new Error('Aborted'), {
      baseUrl: 'http://100.65.214.20:8000',
      timedOut: true,
    });

    expect(formatted.status).toBe(0);
    expect(formatted.message.includes('timed out')).toBe(true);
    expect(formatted.message.includes('http://100.65.214.20:8000')).toBe(true);
  });

  it('detects AbortError safely', () => {
    const err = new Error('The operation was aborted.');
    err.name = 'AbortError';
    expect(isAbortError(err)).toBe(true);
    expect(isAbortError(new Error('Other'))).toBe(false);
  });
});
