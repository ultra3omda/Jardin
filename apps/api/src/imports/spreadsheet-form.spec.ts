import {
  Controller,
  ForbiddenException,
  type INestApplication,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { SpreadsheetForm } from './spreadsheet-form';

const MEGABYTE = 1024 * 1024;
const BOUNDARY = 'the-end-of-a-part';
const FORM = `multipart/form-data; boundary=${BOUNDARY}`;

/** A part of a form, as it goes over the network. */
const part = (disposition: string, content = 'v') =>
  `--${BOUNDARY}\r\nContent-Disposition: ${disposition}\r\n\r\n${content}\r\n`;
const file = (content = 'Nom\nCP-A', name = 'file') =>
  part(`form-data; name="${name}"; filename="classes.csv"`, content);
const FIELD = part('form-data; name="dryRun"', 'false');
const NAMELESS = `--${BOUNDARY}\r\nContent-Type: text/plain\r\n\r\nv\r\n`;
const END = `--${BOUNDARY}--\r\n`;

@Controller()
class Imports {
  @Post()
  @UseInterceptors(new SpreadsheetForm(MEGABYTE, 'FILE_TOO_LARGE'))
  read(@UploadedFile() sent?: Express.Multer.File) {
    return { bytes: sent?.size ?? null };
  }

  @Post('refused')
  @UseInterceptors(new SpreadsheetForm(MEGABYTE, 'FILE_TOO_LARGE'))
  refuse() {
    throw new ForbiddenException({ code: 'NOT_YOURS', message: 'Not yours.' });
  }
}

describe('SpreadsheetForm', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ controllers: [Imports] }).compile();
    app = moduleRef.createNestApplication();
    await app.listen(0, '127.0.0.1');
  });

  afterAll(() => app.close());

  const send = (body: string, type = FORM, locale = 'fr', path = '/') =>
    request(app.getHttpServer())
      .post(`${path}?locale=${locale}`)
      .set('Content-Type', type)
      .send(body);

  it('reads the file the pages send, up to the last byte allowed', async () => {
    expect((await send(file() + END).expect(201)).body).toEqual({ bytes: 8 });
    expect((await send(file('x'.repeat(MEGABYTE)) + END).expect(201)).body).toEqual({
      bytes: MEGABYTE,
    });
  });

  it('says how heavy a file may be, in the language of whoever sends it', async () => {
    const tooHeavy = file('x'.repeat(MEGABYTE + 1)) + END;

    expect((await send(tooHeavy).expect(413)).body).toEqual({
      code: 'FILE_TOO_LARGE',
      message: 'Ce fichier dépasse 1 Mo. Répartissez ses lignes dans plusieurs fichiers.',
      megabytes: 1,
    });
    expect((await send(tooHeavy, FORM, 'es').expect(413)).body.message).toContain('1 MB');
  });

  it.each([
    ['two files', file() + file() + END],
    ['a file and something else', file() + FIELD + END],
    ['something else and a file', FIELD + file() + END],
    ['a file under another name', file('v', 'document') + END],
    ['a file without a name', part('form-data; filename="classes.csv"') + END],
    ['a field without a name', part('form-data') + END],
    ['more parts than one', file() + NAMELESS + END],
    ['a part that nobody can read', `--${BOUNDARY}\r\n: nothing\r\n\r\nv\r\n${END}`],
    ['a form cut in the middle', file().slice(0, -4)],
    ['nothing at all', ''],
    ['a form without its frontier', file() + END, 'multipart/form-data'],
    ['a frontier that is not there', file() + END, 'multipart/form-data; boundary=elsewhere'],
    ['another kind of message', file() + END, `multipart/mixed; boundary=${BOUNDARY}`],
    ['a kind that does not exist', file() + END, `multipart/form-data-x; boundary=${BOUNDARY}`],
    ['a kind cut in the middle', file() + END, 'multipart/form-data; boundary'],
    ['no form', '{}', 'application/json'],
  ])('asks for the file when it gets %s', async (_what, body, type = FORM) => {
    const answer = await send(body, type).expect(400);

    expect(answer.body).toEqual({
      code: 'FILE_REQUIRED',
      message: 'Choisissez un fichier à importer.',
    });
  });

  it('leaves the answers of the import as they are', async () => {
    // A form where no file was chosen: the import says it itself.
    expect((await send(END).expect(201)).body).toEqual({ bytes: null });

    const refused = await send(file() + END, FORM, 'fr', '/refused').expect(403);
    expect(refused.body).toEqual({ code: 'NOT_YOURS', message: 'Not yours.' });
  });
});
