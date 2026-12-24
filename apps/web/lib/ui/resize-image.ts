import { PHOTO_SIDE, lightened } from '@ecole-saas/shared';

import { NO_ANSWER_STATUS, PHOTO_UNREADABLE } from '@/lib/api/api-error';
import { apiFailure } from '@/lib/api/error-message';

export { resizeImage } from '@ecole-saas/shared';

/**
 * What leaves the browser for a file that somebody chose: a photo is redrawn first, lighter and
 * without the place where it was taken.
 */
export async function readyToSend(file: File, longestSide = PHOTO_SIDE): Promise<File> {
  try {
    return await lightened(file, longestSide);
  } catch {
    throw apiFailure(NO_ANSWER_STATUS, PHOTO_UNREADABLE);
  }
}
