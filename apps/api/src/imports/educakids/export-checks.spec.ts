import { describe, expect, it } from 'vitest';

import { checkExport } from './export-checks';
import {
  EXPORT_FILES,
  type EducakidsExport,
  type ExportedPupil,
  type Manifest,
} from './export-files';

const pupil = (line: number, groupId: string): ExportedPupil => ({
  line,
  ekId: String(line),
  groupId,
  groupLabel: 'Jardin 3 ans: Les Essais',
  name: 'Testfam Sami',
  birthDate: '2021-03-04',
  phone: '',
  sex: 'M',
});

const { pupils, teachers, cash, cheques } = EXPORT_FILES;
const manifest: Manifest = {
  extractedAt: '2026-12-23T10:15:00+01:00',
  groups: [
    { id: '710', pupils: 2 },
    { id: '711', pupils: 1 },
  ],
  rows: { [pupils]: 3, [teachers]: 0, [cash]: 1, [cheques]: 0 },
};

const content = (data: Partial<EducakidsExport> = {}): EducakidsExport => ({
  manifest,
  pupils: [pupil(1, '710'), pupil(2, '710'), pupil(3, '711')],
  teachers: [],
  cash: [{ col3: 'Montant' }],
  cheques: [],
  ...data,
});

const codes = (data: Partial<EducakidsExport> = {}) =>
  checkExport(content(data)).map(({ code, item }) => `${code} ${item}`);

describe('checkExport', () => {
  it('has nothing to say of an export that agrees with its counts', () => {
    expect(codes()).toEqual([]);
  });

  it('says when nothing proves that the export is complete', () => {
    expect(codes({ manifest: null })).toEqual(['unverified-export manifest.json absent']);
  });

  it('says which file and which group lost rows on the way', () => {
    expect(codes({ pupils: [pupil(1, '710'), pupil(3, '711')] })).toEqual([
      'unverified-export students.json (3 lignes annoncées, 2 lues)',
      'unverified-export groupe#710 (2 élèves annoncés, 1 lu)',
    ]);
  });

  it('says which group or file nobody counted', () => {
    const { [cash]: _cash, ...rows } = manifest.rows;

    expect(
      codes({
        manifest: { ...manifest, rows, groups: [{ id: '710', pupils: 2 }] },
      }),
    ).toEqual([
      'unverified-export export_ExportExcel.json (0 ligne annoncée, 1 lue)',
      'unverified-export groupe#711 (0 élève annoncé, 1 lu)',
    ]);
  });

  it('lists the groups EducaKids has without anybody in them', () => {
    const groups = [...manifest.groups, { id: '712', pupils: 0 }];

    expect(codes({ manifest: { ...manifest, groups } })).toEqual(['empty-groups groupe#712']);
  });
});
