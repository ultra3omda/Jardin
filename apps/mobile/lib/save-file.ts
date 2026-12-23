import { Platform } from 'react-native';

import { fetchApiBlob } from '@/lib/api/client';

/** Only the web build can keep a file: the phone app has nowhere to put one yet. */
export const canSaveFiles = (): boolean => Platform.OS === 'web';

/**
 * Saves a file of the API on the computer of the person. Its address stays valid until the
 * page is closed: Safari only reads the file after the click.
 */
export async function saveFile(path: string, name: string): Promise<void> {
  const content = await fetchApiBlob(path);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(content);
  link.download = name;
  link.click();
}
