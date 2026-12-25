import { type EducakidsExport, EXPORT_FILES, type Manifest } from './export-files';
import { groupBy } from '../../common/group-by';
import { groupRef, type Remark, remarksOn } from './remarks';

/**
 * Compares the files with what the extractor counted while it was reading EducaKids:
 * a class that failed to load used to be missing without a word.
 */
export function checkExport(content: EducakidsExport): Remark[] {
  const { manifest } = content;
  if (!manifest) return remarksOn('unverified-export', [`${EXPORT_FILES.manifest} absent`]);
  return [
    ...remarksOn('unverified-export', [
      ...lostRows(content, manifest),
      ...lostPupils(content, manifest),
    ]),
    ...remarksOn(
      'empty-groups',
      manifest.groups.filter(({ pupils }) => pupils === 0).map(({ id }) => groupRef(id)),
    ),
  ];
}

function lostRows(content: EducakidsExport, { rows }: Manifest): string[] {
  const files = ['pupils', 'teachers', 'cash', 'cheques'] as const;
  return files.flatMap((file) => {
    const name = EXPORT_FILES[file];
    const announced = rows[name] ?? 0;
    const read = content[file].length;
    if (read === announced) return [];
    return `${name} (${count(announced, 'ligne')} ${agree(announced, 'annoncée')}, ${read} ${agree(read, 'lue')})`;
  });
}

function lostPupils({ pupils }: EducakidsExport, { groups }: Manifest): string[] {
  const byGroup = groupBy(pupils, ({ groupId }) => groupId);
  const announced = new Map(groups.map((group) => [group.id, group.pupils]));
  return [...new Set([...announced.keys(), ...byGroup.keys()])].flatMap((id) => {
    const expected = announced.get(id) ?? 0;
    const read = byGroup.get(id)?.length ?? 0;
    if (read === expected) return [];
    return `${groupRef(id)} (${count(expected, 'élève')} ${agree(expected, 'annoncé')}, ${read} ${agree(read, 'lu')})`;
  });
}

function count(number: number, noun: string): string {
  return `${number} ${agree(number, noun)}`;
}

function agree(number: number, word: string): string {
  return number > 1 ? `${word}s` : word;
}
