import { lightened } from '@ecole-saas/shared';
import { Platform } from 'react-native';

import i18n from '@/lib/i18n';
import { fetchApi } from './client';

interface UploadSlot {
  uploadUrl: string;
  finalUrl: string;
  expiresIn: number;
}

interface UploadRequest {
  /** The address of the API that gives a place in the storage. */
  slotPath: string;
  /** What the API has to know besides the kind of file, to give that place. */
  slot?: Record<string, string>;
  /** The kinds of files the person may choose. */
  accept: string;
  /** Why the chosen file cannot be sent, if it cannot. */
  whatIsWrong?: (file: File) => string | null;
  /**
   * Longest side of a photo, which is then redrawn: lighter, and without the place where it was
   * taken. Without it, an image goes as it is.
   */
  photoSide?: number;
  /** What to say when the storage did not take the file. */
  failure: string;
}

/** The little of the browser this needs: the phone app is compiled without its types. */
interface FileInput {
  type: string;
  accept: string;
  files: ArrayLike<File> | null;
  oncancel: (() => void) | null;
  onchange: (() => void) | null;
  click: () => void;
}

/**
 * Web build only: lets the person choose a file, sends it to the storage and
 * gives its address. `null` when nothing was chosen, and on a phone app, which
 * has no file picker yet.
 */
export async function pickAndUpload({
  slotPath,
  slot,
  accept,
  whatIsWrong,
  photoSide,
  failure,
}: UploadRequest): Promise<string | null> {
  if (Platform.OS !== 'web') return null;
  const chosen = await chooseFile(accept);
  if (!chosen) return null;
  const wrong = whatIsWrong?.(chosen);
  if (wrong) throw new Error(wrong);
  const file = photoSide ? await redrawn(chosen, photoSide) : chosen;

  // The place takes a file of this kind and of this weight, and nothing else.
  const signed = await fetchApi<UploadSlot>(slotPath, {
    method: 'POST',
    body: JSON.stringify({ ...slot, contentType: file.type, size: file.size }),
  });
  const sent = await fetch(signed.uploadUrl, {
    method: 'PUT',
    body: file,
    headers: { 'Content-Type': file.type },
  });
  if (!sent.ok) throw new Error(failure);
  return signed.finalUrl;
}

async function redrawn(file: File, longestSide: number): Promise<File> {
  try {
    return await lightened(file, longestSide);
  } catch {
    throw new Error(i18n.t('common.photoUnreadable'));
  }
}

/** Opens the file chooser of the browser. `null` when nothing was chosen. */
export function chooseFile(accept: string): Promise<File | null> {
  const { document } = globalThis as unknown as {
    document: { createElement: (tag: 'input') => FileInput };
  };
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    // No `capture`: it opens the camera at once, and the gallery cannot be reached.
    input.accept = accept;
    input.oncancel = () => resolve(null);
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });
}
