const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

/**
 * Validates Markdown link targets so only safe HTTP(S) and mailto URLs are
 * opened when tapped in native or web clients.
 */
export function sanitizeMarkdownUrl(href: string): string | null {
  const trimmed = href.trim();
  if (!trimmed || /[\u0000-\u001F\u007F]/.test(trimmed)) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
      return null;
    }
    if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && !parsed.hostname) {
      return null;
    }
    if (parsed.protocol === 'mailto:') {
      const target = trimmed.slice('mailto:'.length).split('?')[0].trim();
      if (!target) {
        return null;
      }
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function countOccurrences(input: string, needle: string): number {
  let count = 0;
  let index = input.indexOf(needle);
  while (index !== -1) {
    count += 1;
    index = input.indexOf(needle, index + needle.length);
  }
  return count;
}

/**
 * Normalizes line endings and temporarily closes unfinished trailing fences,
 * inline code, or bold markers while an SSE response is still streaming.
 */
export function normalizeStreamingMarkdown(markdown: string, isStreaming = false): string {
  const normalized = markdown.replace(/\r\n/g, '\n');
  if (!isStreaming || normalized.length === 0) {
    return normalized;
  }

  const fenceMatches = normalized.match(/^[ ]{0,3}```/gm);
  if (fenceMatches && fenceMatches.length % 2 === 1) {
    return `${normalized}\n\`\`\``;
  }

  const lastNewline = normalized.lastIndexOf('\n');
  const tail = lastNewline === -1 ? normalized : normalized.slice(lastNewline + 1);

  if (countOccurrences(tail, '`') % 2 === 1) {
    return `${normalized}\``;
  }

  if (countOccurrences(tail, '**') % 2 === 1) {
    return `${normalized}**`;
  }

  return normalized;
}
