import { describe, expect, it } from 'bun:test';
import {
  normalizeStreamingMarkdown,
  sanitizeMarkdownUrl,
} from './hunter-markdown.utils';

describe('sanitizeMarkdownUrl', () => {
  it('allows valid https, http, and mailto URLs and trims surrounding spaces', () => {
    expect(sanitizeMarkdownUrl(' https://example.com/jobs?id=1 ')).toBe(
      'https://example.com/jobs?id=1',
    );
    expect(sanitizeMarkdownUrl('http://localhost:8000/docs')).toBe(
      'http://localhost:8000/docs',
    );
    expect(sanitizeMarkdownUrl('mailto:hr@example.com')).toBe('mailto:hr@example.com');
  });

  it('rejects unsafe, malformed, and empty URLs', () => {
    expect(sanitizeMarkdownUrl('javascript:alert(1)')).toBe(null);
    expect(sanitizeMarkdownUrl('data:text/html,<script>alert(1)</script>')).toBe(null);
    expect(sanitizeMarkdownUrl('file:///etc/passwd')).toBe(null);
    expect(sanitizeMarkdownUrl('mailto:')).toBe(null);
    expect(sanitizeMarkdownUrl('/relative/path')).toBe(null);
    expect(sanitizeMarkdownUrl('   ')).toBe(null);
  });
});

describe('normalizeStreamingMarkdown', () => {
  it('normalizes CRLF without modifying completed text when not streaming', () => {
    const raw = '**Summary**\r\n- Item `alpha`';
    expect(normalizeStreamingMarkdown(raw, false)).toBe('**Summary**\n- Item `alpha`');
    expect(normalizeStreamingMarkdown('**unclosed', false)).toBe('**unclosed');
  });

  it('closes unfinished fenced code blocks while streaming', () => {
    const partial = 'Example:\n```ts\nconst x = 1;';
    expect(normalizeStreamingMarkdown(partial, true)).toBe(
      'Example:\n```ts\nconst x = 1;\n```',
    );
  });

  it('closes unfinished inline code spans or bold markers on the final line while streaming', () => {
    expect(normalizeStreamingMarkdown('Run `bun test', true)).toBe('Run `bun test`');
    expect(normalizeStreamingMarkdown('Top role: **Backend Engineer', true)).toBe(
      'Top role: **Backend Engineer**',
    );
  });

  it('leaves already balanced streaming markdown untouched', () => {
    const balanced = '- **Backend Engineer** at `Acme`\n- Remote role';
    expect(normalizeStreamingMarkdown(balanced, true)).toBe(balanced);
  });
});
