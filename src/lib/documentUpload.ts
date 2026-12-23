import type { ChatAttachmentKind, UiLanguage } from '../types.ts';
import { UI_COPY } from './i18n.ts';

export const MAX_UPLOAD_DOCUMENT_BYTES = 5 * 1024 * 1024;

export const ALLOWED_DOCUMENT_ACCEPT =
  '.pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown';

export interface ReadUploadedDocumentResult {
  name: string;
  mimeType: string;
  sizeBytes: number;
  dataBase64: string;
  kind: ChatAttachmentKind;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function inferMimeType(file: File): string {
  if (file.type && file.type.trim()) return file.type.trim();
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (lower.endsWith('.md')) return 'text/markdown';
  if (lower.endsWith('.txt')) return 'text/plain';
  return 'application/octet-stream';
}

export function validateDocumentFile(file: File, uiLang: UiLanguage): string | null {
  const errCopy = UI_COPY[uiLang].chat.fileUpload;
  const lowerName = file.name.trim().toLowerCase();
  const lowerMime = (file.type || '').trim().toLowerCase();

  if (lowerName.endsWith('.doc') || lowerMime === 'application/msword') {
    return errCopy.legacyDocError;
  }

  const isSupportedExt =
    lowerName.endsWith('.pdf') ||
    lowerName.endsWith('.docx') ||
    lowerName.endsWith('.txt') ||
    lowerName.endsWith('.md');

  const isSupportedMime =
    lowerMime === 'application/pdf' ||
    lowerMime ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    lowerMime === 'text/plain' ||
    lowerMime === 'text/markdown';

  if (!isSupportedExt && !isSupportedMime) {
    return errCopy.invalidTypeError;
  }

  if (file.size <= 0) {
    return errCopy.emptyError;
  }

  if (file.size > MAX_UPLOAD_DOCUMENT_BYTES) {
    return errCopy.tooLargeError;
  }

  return null;
}

export function inferAttachmentKind(fileName: string): ChatAttachmentKind {
  const lower = fileName.toLowerCase();
  if (
    /vakansiy|vacancy|job|posting|jd\b|spec|role|position|iş elan|ваканс/.test(lower)
  ) {
    return 'job_spec';
  }
  if (/cv|resume|résumé|резюме|curriculum/.test(lower)) {
    return 'cv';
  }
  return 'document';
}

export async function readDocumentFileAsBase64(
  file: File,
  uiLang: UiLanguage,
  overrideKind?: ChatAttachmentKind
): Promise<ReadUploadedDocumentResult> {
  const validationError = validateDocumentFile(file, uiLang);
  if (validationError) {
    throw new Error(validationError);
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });

  const commaIdx = dataUrl.indexOf(',');
  const dataBase64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;

  return {
    name: file.name,
    mimeType: inferMimeType(file),
    sizeBytes: file.size,
    dataBase64,
    kind: overrideKind || inferAttachmentKind(file.name),
  };
}
