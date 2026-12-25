import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import { namedRefusal } from '@ecole-saas/shared';

const MEGABYTE = 1024 * 1024;

/**
 * The heaviest file that is taken, in megabytes. It is written here and nowhere else: the pages
 * and the phone ask before they send, and are refused at once.
 */
export const HEAVIEST_FILE = {
  /** As a phone takes it. Most of them are drawn again, smaller, before they leave. */
  photo: 10,
  /** A circular, the attachment of a homework, a signed contract. */
  document: 20,
  /** A few minutes of a class. */
  film: 200,
  /** The logo of a school and the icon of its tabs: every page opens them. */
  logo: 2,
} as const;

export type KindOfFile = keyof typeof HEAVIEST_FILE;

/** A file that is about to be sent to the storage, as whoever sends it describes it. */
export interface AnnouncedFile {
  contentType: string;
  /** In bytes. None from a page opened before the API asked for it. */
  size?: number | null;
}

/**
 * The weight of an announced file, unless it is refused. The link is then signed for this very
 * weight (`R2Service.signedPutUrl`): what was announced and what is sent cannot differ.
 */
export function acceptedSize({ size }: AnnouncedFile, kind: KindOfFile): number {
  if (size === undefined || size === null) {
    throw new BadRequestException({
      code: 'UPLOAD_SIZE_MISSING',
      message: 'Rechargez la page, puis envoyez de nouveau le fichier.',
    });
  }
  if (size < 1) {
    throw new BadRequestException({
      code: 'UPLOAD_EMPTY',
      message: 'Ce fichier est vide. Choisissez-en un autre.',
    });
  }
  const megabytes = HEAVIEST_FILE[kind];
  // This way round, a limit that is not a number refuses as well.
  if (!(size <= megabytes * MEGABYTE)) {
    throw new PayloadTooLargeException({
      code: 'UPLOAD_TOO_LARGE',
      message: namedRefusal('fr', 'UPLOAD_TOO_LARGE', { megabytes }),
      megabytes,
    });
  }
  return size;
}
