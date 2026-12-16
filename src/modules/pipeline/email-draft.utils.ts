export interface EmailDraftPayload {
  to?: string;
  subject?: string;
  body?: string;
}

const MAX_GMAIL_URL_LENGTH = 1800;

export function hasEmailDraftContent(draft?: EmailDraftPayload | null): boolean {
  if (!draft) return false;
  return Boolean(draft.to?.trim() || draft.subject?.trim() || draft.body?.trim());
}

function encodeGmailComposeUrl(to: string, subject: string, body: string): string {
  const params = new URLSearchParams();
  params.set('view', 'cm');
  params.set('fs', '1');
  if (to) params.set('to', to);
  if (subject) params.set('su', subject);
  if (body) params.set('body', body);
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export function buildGmailComposeUrl(draft: EmailDraftPayload): {
  url: string;
  truncated: boolean;
} {
  const to = (draft.to ?? '').trim();
  const subject = (draft.subject ?? '').trim();
  const body = (draft.body ?? '').trim();

  const fullUrl = encodeGmailComposeUrl(to, subject, body);
  if (fullUrl.length <= MAX_GMAIL_URL_LENGTH || !body) {
    return { url: fullUrl, truncated: false };
  }

  let low = 0;
  let high = body.length;
  let best = '';
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const candidateBody = mid > 0 ? `${body.slice(0, mid).trimEnd()}...` : '';
    const candidateUrl = encodeGmailComposeUrl(to, subject, candidateBody);
    if (candidateUrl.length <= MAX_GMAIL_URL_LENGTH) {
      best = candidateUrl;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return {
    url: best || encodeGmailComposeUrl(to, subject, ''),
    truncated: true,
  };
}

export function buildMailtoUrl(draft: EmailDraftPayload): string {
  const to = encodeURIComponent((draft.to ?? '').trim());
  const params = new URLSearchParams();
  const subject = (draft.subject ?? '').trim();
  const body = (draft.body ?? '').trim();
  if (subject) params.set('subject', subject);
  if (body) params.set('body', body);
  const query = params.toString();
  return query ? `mailto:${to}?${query}` : `mailto:${to}`;
}

export function formatDraftForClipboard(draft: EmailDraftPayload): string {
  const parts: string[] = [];
  const to = (draft.to ?? '').trim();
  const subject = (draft.subject ?? '').trim();
  const body = (draft.body ?? '').trim();

  if (to) parts.push(`To: ${to}`);
  if (subject) parts.push(`Subject: ${subject}`);
  if (body) {
    if (parts.length > 0) parts.push('');
    parts.push(body);
  }
  return parts.join('\n');
}
