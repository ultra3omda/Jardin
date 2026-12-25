import { HttpException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';

import { acceptedSize, HEAVIEST_FILE, type KindOfFile } from './announced-file';
import { AnnouncedSizeDto } from './announced-size.dto';

const MEGABYTE = 1024 * 1024;

/** The refusal of a file of this weight: its status, and what the browser reads. */
function refusalOf(size: number | null | undefined, kind: KindOfFile = 'photo') {
  try {
    acceptedSize({ contentType: 'image/png', size }, kind);
    return undefined;
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    return { status: error.getStatus(), ...(error.getResponse() as object) };
  }
}

describe('acceptedSize', () => {
  it('knows how heavy each kind of file may be', () => {
    expect(HEAVIEST_FILE).toEqual({ photo: 10, document: 20, film: 200, logo: 2 });
  });

  it.each(Object.entries(HEAVIEST_FILE) as [KindOfFile, number][])(
    'takes a %s of %i MB, and not one byte more',
    (kind, megabytes) => {
      const heaviest = megabytes * MEGABYTE;

      expect(acceptedSize({ contentType: 'any/type', size: heaviest }, kind)).toBe(heaviest);
      expect(refusalOf(heaviest + 1, kind)).toEqual({
        status: 413,
        code: 'UPLOAD_TOO_LARGE',
        message: `Ce fichier dépasse ${megabytes} Mo. Choisissez-en un plus léger.`,
        megabytes,
      });
    },
  );

  it.each([undefined, null])('asks a page from before the update to be reloaded (%s)', (size) => {
    expect(refusalOf(size)).toEqual({
      status: 400,
      code: 'UPLOAD_SIZE_MISSING',
      message: 'Rechargez la page, puis envoyez de nouveau le fichier.',
    });
  });

  it('takes no file of a kind it does not know', () => {
    expect(refusalOf(1, 'constructor' as KindOfFile)).toMatchObject({ code: 'UPLOAD_TOO_LARGE' });
  });

  it('says that a file is empty', () => {
    expect(refusalOf(0)).toMatchObject({ status: 400, code: 'UPLOAD_EMPTY' });
  });
});

describe('AnnouncedSizeDto', () => {
  /** As the global pipe reads a request. */
  const isRead = (size: unknown): boolean => {
    const dto = plainToInstance(AnnouncedSizeDto, { size }, { enableImplicitConversion: true });
    return validateSync(dto).length === 0;
  };

  it.each([1, 184_320, 5_000_000_000])('reads %i bytes', (size) => {
    expect(isRead(size)).toBe(true);
  });

  it.each([-1, 1.5, 'lourd', {}, [1, 2], Number.POSITIVE_INFINITY])('refuses %j', (size) => {
    expect(isRead(size)).toBe(false);
  });
});
