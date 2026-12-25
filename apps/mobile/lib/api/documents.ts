import { Linking, Platform } from 'react-native';

import i18n from '@/lib/i18n';
import { saveFile } from '@/lib/save-file';
import { API_BASE_URL, fetchApi, fetchApiBlob } from './client';

/** In a browser, a PDF is saved like any other file. A phone shows it. */
export const savesDocuments = (): boolean => Platform.OS === 'web';

/** Hands an address over to the browser: that of the phone, or a new tab of the one we are in. */
export async function openInBrowser(address: string): Promise<void> {
  try {
    await Linking.openURL(address);
  } catch {
    throw new Error(i18n.t('common.noBrowser'));
  }
}

/**
 * Gives a PDF of the API to whoever asked for it. The app has nothing to show
 * one with: on a phone it hands the document over to the browser, at an address
 * that needs no session and works for two minutes.
 *
 * @param path of a route that the API marks as opened by a link.
 */
export async function openDocument(path: string, name: string): Promise<void> {
  if (savesDocuments()) {
    saveFile(await fetchApiBlob(path), `${name}.pdf`);
    return;
  }
  const { url } = await fetchApi<{ url: string }>('/api/document-links', {
    method: 'POST',
    body: JSON.stringify({ path }),
  });
  await openInBrowser(`${API_BASE_URL}${url}`);
}
