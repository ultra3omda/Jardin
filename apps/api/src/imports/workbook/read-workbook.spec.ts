import { EventEmitter } from 'node:events';

import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { readWorkbook } from './read-workbook';

const { fork } = vi.hoisted(() => ({ fork: vi.fn() }));
vi.mock('node:child_process', async (original) => {
  const real = await original<typeof import('node:child_process')>();
  fork.mockImplementation(real.fork);
  return { ...real, fork };
});

const SHEET = { headers: ['Nom'], lines: [{ line: 2, cells: ['Amira'] }] };
/** Each reading starts a process, which takes seconds on a busy computer. */
const WITH_PROCESSES = { timeout: 60_000 };

describe('readWorkbook', WITH_PROCESSES, () => {
  let file: Buffer;

  beforeAll(async () => {
    const workbook = new ExcelJS.Workbook();
    workbook.addWorksheet('Élèves').addRows([['Nom'], ['Amira']]);
    file = Buffer.from(await workbook.xlsx.writeBuffer());
  });

  it('reads one file at a time for each school, and leaves room for the others', async () => {
    const first = readWorkbook(file, 10, 'oliviers');
    const second = readWorkbook(file, 10, 'oliviers');
    const fromAnother = readWorkbook(file, 10, 'jasmins');

    await expect(second).rejects.toMatchObject({ response: { code: 'IMPORT_BUSY' } });
    expect(await first).toEqual(SHEET);
    expect(await fromAnother).toEqual(SHEET);
    expect(await readWorkbook(file, 10, 'oliviers')).toEqual(SHEET);
  });

  it('fails that import alone when the machine cannot start one more process', async () => {
    const reader = Object.assign(new EventEmitter(), { send: vi.fn() });
    fork.mockReturnValueOnce(reader);

    const reading = readWorkbook(file, 10, 'oliviers');
    reader.emit('error', new Error('spawn EAGAIN'));

    await expect(reading).rejects.toThrow('spawn EAGAIN');
    // Node reports the question that could not be sent as well.
    expect(() => reader.emit('error', new Error('write EPIPE'))).not.toThrow();
    expect(await readWorkbook(file, 10, 'oliviers')).toEqual(SHEET);
  });
});
