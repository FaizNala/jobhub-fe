import { Platform, Share } from 'react-native';

/** Copies plain text to clipboard on web or opens the native share sheet. */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  const normalized = text.trim();
  if (!normalized) return false;

  if (Platform.OS === 'web') {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      return false;
    }
    try {
      await navigator.clipboard.writeText(normalized);
      return true;
    } catch {
      return false;
    }
  }

  try {
    await Share.share({ message: normalized });
    return true;
  } catch {
    return false;
  }
}
