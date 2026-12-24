/**
 * Every call to the API must go through client.ts. A module with its own fetch
 * keeps failing with 401 once the 15-minute access token has expired.
 */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));

import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { Linking, Platform } from 'react-native';
import { openActivityReport } from '../activities';
import { fetchAttendanceSheet, saveAttendanceBulk } from '../attendance';
import { openReportCard } from '../bulletins';
import { openContractPdf } from '../commercial';
import { runImport } from '../imports';
import { deleteStudent, listStudents } from '../students';
import { API_BASE_URL, ApiError } from '../client';
import { endSession, openSession } from '@/lib/auth/session';
import { installFakeApi, json, type ApiCall } from '@/lib/test-utils/fake-api';
import { TEACHER, sessionOf } from '@/lib/test-utils/sessions';

const OLD = sessionOf(TEACHER, 'old');
const NEW = sessionOf(TEACHER, 'new');

function onceRenewed(answer: () => Response) {
  return (call: ApiCall) =>
    call.authorization === `Bearer ${NEW.accessToken}`
      ? answer()
      : json(401, { message: 'Unauthorized' });
}

/** The few browser functions used to open or download a file. */
function installBrowser() {
  const link = { href: '', download: '', click: jest.fn() };
  const opened = jest.fn(() => ({}));
  Object.assign(globalThis, { document: { createElement: () => link }, open: opened });
  jest.spyOn(URL, 'createObjectURL').mockReturnValue('blob:file');
  jest.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
  return { link, opened };
}

beforeEach(async () => {
  await openSession(OLD);
});

afterEach(async () => {
  await endSession(null);
  jest.restoreAllMocks();
  Reflect.deleteProperty(globalThis, 'document');
  Reflect.deleteProperty(globalThis, 'open');
});

describe('a call made with an expired access token goes through', () => {
  it('for attendance', async () => {
    const sheet = { classId: 'class-1', lines: [] };
    const api = installFakeApi({
      'POST /api/auth/refresh': () => json(200, NEW),
      'GET /api/attendance/sheet': onceRenewed(() => json(200, sheet)),
      'POST /api/attendance/bulk': onceRenewed(() => json(201, [])),
    });

    await expect(fetchAttendanceSheet('class-1', '2026-10-01')).resolves.toEqual(sheet);
    await expect(
      saveAttendanceBulk('class-1', '2026-10-01', [{ studentId: 's1', status: 'ABSENT' }]),
    ).resolves.toEqual([]);

    expect(api.callsTo('POST /api/attendance/bulk')[0]?.body).toEqual({
      classId: 'class-1',
      date: '2026-10-01',
      entries: [{ studentId: 's1', status: 'ABSENT' }],
    });
  });

  it('for students', async () => {
    const page = { items: [], total: 0, page: 1, pageSize: 20 };
    installFakeApi({
      'POST /api/auth/refresh': () => json(200, NEW),
      'GET /api/students': onceRenewed(() => json(200, page)),
      'DELETE /api/students/s1': () => new Response(null, { status: 204 }),
    });

    await expect(listStudents({ search: 'ben' })).resolves.toEqual(page);
    await expect(deleteStudent('s1')).resolves.toBeNull();
  });

  it('for a file import, sent again in full', async () => {
    const result = { entity: 'students', total: 1, valid: 1, imported: 0, dryRun: true };
    const api = installFakeApi({
      'POST /api/auth/refresh': () => json(200, NEW),
      'POST /api/imports/students': onceRenewed(() => json(200, result)),
    });
    const file = new File(['nom;prenom'], 'eleves.csv', { type: 'text/csv' });

    await expect(runImport('students', file, true)).resolves.toEqual(result);

    const [first, replay] = api.callsTo('POST /api/imports/students');
    expect(first?.contentType).toBeNull();
    expect((replay?.body as FormData).get('file')).toBeInstanceOf(File);
  });

  it('for the PDF of a report card', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const { link } = installBrowser();
    installFakeApi({
      'POST /api/auth/refresh': () => json(200, NEW),
      'GET /api/bulletins/s1/p1/pdf': onceRenewed(() => new Response('%PDF')),
    });

    await openReportCard({ studentId: 's1', gradePeriodId: 'p1', fileName: 'bulletin' });

    expect(link).toMatchObject({ href: 'blob:file', download: 'bulletin.pdf' });
    expect(link.click).toHaveBeenCalledTimes(1);
  });

  it('for the PDF of an activity report', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const { link } = installBrowser();
    installFakeApi({
      'POST /api/auth/refresh': () => json(200, NEW),
      'GET /api/activities/a1/report/pdf': onceRenewed(() => new Response('%PDF')),
    });

    await openActivityReport({ id: 'a1', name: 'Sortie au zoo' });

    expect(link).toMatchObject({ href: 'blob:file', download: 'Rapport - Sortie au zoo.pdf' });
    expect(link.click).toHaveBeenCalledTimes(1);
  });

  it('for the address of a document that a phone opens in its browser', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const opened = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const url = '/api/activities/a1/report/pdf?link=two-minutes';
    installFakeApi({
      'POST /api/auth/refresh': () => json(200, NEW),
      'POST /api/document-links': onceRenewed(() => json(201, { url })),
    });

    await openActivityReport({ id: 'a1', name: 'Sortie au zoo' });

    expect(opened).toHaveBeenCalledWith(`${API_BASE_URL}${url}`);
  });

  it('for the contract of an organisation', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    const { opened } = installBrowser();
    installFakeApi({
      'POST /api/auth/refresh': () => json(200, NEW),
      'GET /api/commercial/organizations/o1/contract': onceRenewed(() =>
        json(200, { url: 'https://files.test/contract.pdf', fileName: 'contract.pdf' }),
      ),
    });

    await openContractPdf('o1');

    expect(opened).toHaveBeenCalledWith(
      'https://files.test/contract.pdf',
      '_blank',
      'noopener,noreferrer',
    );
  });
});

it('reports a refused save as an ApiError, like every other call', async () => {
  installFakeApi({
    'POST /api/attendance/bulk': () =>
      json(403, { code: 'NOT_ASSIGNED_TO_CLASS', message: 'Classe non affectée' }),
  });

  const failure = saveAttendanceBulk('class-1', '2026-10-01', []);

  await expect(failure).rejects.toBeInstanceOf(ApiError);
  await expect(failure).rejects.toMatchObject({ status: 403, message: 'Classe non affectée' });
});

describe('source code of the app', () => {
  const ROOT = join(__dirname, '../../..');
  const CLIENT = 'lib/api/client.ts';

  function sources(folder: string): string[] {
    return readdirSync(join(ROOT, folder), { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.tsx?$/.test(file) && !/__tests__|test-utils/.test(file))
      .map((file) => relative(ROOT, join(ROOT, folder, file)).replace(/\\/g, '/'));
  }

  const files = ['app', 'components', 'lib'].flatMap(sources);

  function filesMatching(pattern: RegExp): string[] {
    return files.filter((file) => pattern.test(readFileSync(join(ROOT, file), 'utf8')));
  }

  it('reads the API address in client.ts only', () => {
    expect(filesMatching(/EXPO_PUBLIC_API_URL/)).toEqual([CLIENT]);
  });

  it('calls fetch in client.ts only, apart from uploads to a signed storage address', () => {
    expect(filesMatching(/(?<![\w.])fetch\((?!signed\.uploadUrl)/)).toEqual([CLIENT]);
  });
});
