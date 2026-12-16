import { describe, expect, it } from 'bun:test';
import {
  buildGmailComposeUrl,
  buildMailtoUrl,
  formatDraftForClipboard,
  hasEmailDraftContent,
} from './email-draft.utils';

describe('email-draft.utils', () => {
  it('detects empty vs populated drafts cleanly', () => {
    expect(hasEmailDraftContent(undefined)).toBe(false);
    expect(hasEmailDraftContent({ to: '  ', subject: '', body: '\n' })).toBe(false);
    expect(hasEmailDraftContent({ subject: 'Follow-up' })).toBe(true);
  });

  it('builds Gmail compose and mailto URLs with optional recipient', () => {
    const res = buildGmailComposeUrl({
      subject: 'Application: Go Engineer',
      body: 'Hello hiring team, attached is my CV.',
    });
    expect(res.truncated).toBe(false);
    expect(res.url.includes('https://mail.google.com/mail/?view=cm&fs=1')).toBe(true);
    expect(res.url.includes('&to=')).toBe(false);
    expect(res.url.includes('su=Application%3A+Go+Engineer')).toBe(true);

    const mailto = buildMailtoUrl({
      to: 'hr@xendit.co',
      subject: 'Interview',
      body: 'Confirmed for Thursday.',
    });
    expect(mailto).toBe(
      'mailto:hr%40xendit.co?subject=Interview&body=Confirmed+for+Thursday.'
    );
  });

  it('caps oversized Gmail URLs and marks truncated for clipboard fallback', () => {
    const longBody = 'Experienced distributed Go systems engineer. '.repeat(120);
    const res = buildGmailComposeUrl({
      to: 'talent@company.com',
      subject: 'Senior Go Application',
      body: longBody,
    });
    expect(res.truncated).toBe(true);
    expect(res.url.length <= 1800).toBe(true);
    expect(formatDraftForClipboard({ to: 'hr@x.co', subject: 'Hi', body: 'Body copy' })).toBe(
      'To: hr@x.co\nSubject: Hi\n\nBody copy'
    );
  });
});
