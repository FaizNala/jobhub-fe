import * as Linking from 'expo-linking';
import { Platform, Share } from 'react-native';
import {
  buildGmailComposeUrl,
  buildMailtoUrl,
  EmailDraftPayload,
  formatDraftForClipboard,
  hasEmailDraftContent,
} from './email-draft.utils';

export async function copyEmailDraft(draft: EmailDraftPayload): Promise<boolean> {
  const text = formatDraftForClipboard(draft);
  if (!text) return false;

  if (Platform.OS === 'web') {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      return false;
    }
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  try {
    await Share.share({
      message: text,
      title: (draft.subject ?? '').trim() || 'Email Draft',
    });
    return true;
  } catch {
    return false;
  }
}

export async function openDraftInGmail(draft: EmailDraftPayload): Promise<{
  opened: boolean;
  copiedFullDraft: boolean;
}> {
  if (!hasEmailDraftContent(draft)) {
    return { opened: false, copiedFullDraft: false };
  }

  if (Platform.OS === 'web') {
    const { url, truncated } = buildGmailComposeUrl(draft);
    const copiedFullDraft = truncated ? await copyEmailDraft(draft) : false;
    try {
      await Linking.openURL(url);
      return { opened: true, copiedFullDraft };
    } catch {
      return { opened: false, copiedFullDraft };
    }
  }

  try {
    await Linking.openURL(buildMailtoUrl(draft));
    return { opened: true, copiedFullDraft: false };
  } catch {
    return { opened: false, copiedFullDraft: false };
  }
}
