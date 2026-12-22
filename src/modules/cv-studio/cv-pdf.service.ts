import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import type { CandidateProfile, CvDocument, CvTemplateId } from './cv.types';
import { renderCvHtml } from './cv-templates';

export function generateResumeHtml(
  profile: CandidateProfile,
  doc?: CvDocument | null,
  templateId?: CvTemplateId
): string {
  return renderCvHtml(profile, doc, templateId);
}

export function ensureWebPrintStyles(): void {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const styleId = 'jobhub-ats-print-styles';
  if (!document.getElementById(styleId)) {
    const style = document.createElement('style');
    style.id = styleId;
    style.innerHTML = `
      @media print {
        @page { size: A4; margin: 12mm 13mm; }
        html, body {
          background: #ffffff !important;
          color: #000000 !important;
          margin: 0 !important;
          padding: 0 !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        body > * { visibility: hidden !important; }
        #ats-cv-paper, #ats-cv-paper * { visibility: visible !important; }
        #ats-cv-paper {
          position: static !important;
          width: 100% !important;
          margin: 0 !important;
          padding: 0 !important;
          border: none !important;
          box-shadow: none !important;
          elevation: 0 !important;
        }
      }
    `;
    document.head.appendChild(style);
  }
}

function printHtmlViaHiddenIframe(html: string): boolean {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;
  try {
    const existing = document.getElementById('jobhub-print-frame');
    if (existing?.parentNode) {
      existing.parentNode.removeChild(existing);
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'jobhub-print-frame';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!frameDoc || !iframe.contentWindow) {
      document.body.removeChild(iframe);
      return false;
    }

    frameDoc.open();
    frameDoc.write(html);
    frameDoc.close();

    const frameWindow = iframe.contentWindow;
    const cleanup = () => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    };

    // Wait for web fonts (capped at 900ms) and clean up on afterprint so iOS Safari/PWA never destroys mid-print.
    const fontsReady = (frameDoc as any).fonts?.ready ?? Promise.resolve();
    const fallbackTimer = new Promise<void>((resolve) => setTimeout(resolve, 900));
    Promise.race([fontsReady, fallbackTimer]).finally(() => {
      let cleaned = false;
      const safeCleanup = () => {
        if (cleaned) return;
        cleaned = true;
        cleanup();
      };
      frameWindow.addEventListener('afterprint', safeCleanup, { once: true });
      setTimeout(safeCleanup, 60_000);
      try {
        frameWindow.focus();
        frameWindow.print();
      } catch {
        safeCleanup();
      }
    });

    return true;
  } catch {
    return false;
  }
}

async function createScopedPdfFile(
  profile: CandidateProfile,
  doc?: CvDocument | null,
  templateId?: CvTemplateId
): Promise<string> {
  const html = generateResumeHtml(profile, doc, templateId);
  const { uri, base64 } = await Print.printToFileAsync({ html, base64: true });

  const baseName = doc?.title || profile.fullName || 'Candidate';
  const cleanFilename = `${baseName.replace(/[^a-zA-Z0-9_-]+/g, '_')}_Resume.pdf`;
  const baseDir = (FileSystem.cacheDirectory || FileSystem.documentDirectory || '').replace(
    /\/?$/,
    '/'
  );
  const targetUri = `${baseDir}${cleanFilename}`;

  try {
    const fileInfo = await FileSystem.getInfoAsync(targetUri);
    if (fileInfo.exists) {
      await FileSystem.deleteAsync(targetUri, { idempotent: true });
    }
  } catch {
    // Ignore stale cache cleanup errors.
  }

  if (base64) {
    await FileSystem.writeAsStringAsync(targetUri, base64, {
      encoding: FileSystem.EncodingType.Base64,
    });
  } else {
    await FileSystem.copyAsync({ from: uri, to: targetUri });
  }
  return targetUri;
}

export async function exportResumePdf(
  profile: CandidateProfile,
  doc?: CvDocument | null,
  templateId?: CvTemplateId
): Promise<boolean> {
  if (Platform.OS === 'web') {
    const html = generateResumeHtml(profile, doc, templateId);
    if (!printHtmlViaHiddenIframe(html)) {
      ensureWebPrintStyles();
      if (typeof window !== 'undefined') {
        window.print();
      }
    }
    return true;
  }

  try {
    const pdfUri = await createScopedPdfFile(profile, doc, templateId);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(pdfUri, {
        UTI: '.pdf',
        mimeType: 'application/pdf',
        dialogTitle: `Export ${doc?.title || profile.fullName}'s Resume PDF`,
      });
      return true;
    }
    return false;
  } catch (error) {
    console.error('Failed to export PDF:', error);
    return false;
  }
}

export async function shareResumePdf(
  profile: CandidateProfile,
  doc?: CvDocument | null,
  templateId?: CvTemplateId
): Promise<boolean> {
  return exportResumePdf(profile, doc, templateId);
}
