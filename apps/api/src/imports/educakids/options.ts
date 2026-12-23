import { parseArgs } from 'node:util';

import { Sex } from '@prisma/client';

import { type GapCode, isGapCode } from './import-gaps';
import { ImportRefusal } from './import-refusal';

export interface ImportOptions {
  slug: string;
  /** The name the school is expected to have: a slug alone is easily mistaken. */
  name: string;
  schoolYear: string | null;
  /** For the pupils whose sex EducaKids does not know. */
  defaultSex: Sex | null;
  /** The gaps accepted, and how many of each. */
  accepted: ReadonlyMap<GapCode, number>;
  /** Without it nothing is written. */
  apply: boolean;
  /** Where the export is, when it is not where the extractor writes it. */
  dataDir: string | null;
}

const USAGE = `Usage : import-educakids.ts --slug <école> --name <nom de l'école>
  [--school-year AAAA-AAAA] [--default-sex M|F] [--accept code:nombre,…] [--data <dossier>] [--apply]
Sans --apply, rien n'est écrit : le script dit ce qu'il ferait et si l'export est complet.`;

const SLUG = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const SCHOOL_YEAR = /^(\d{4})-(\d{4})$/;
const ACCEPTED_GAP = /^([a-z-]+):(\d+)$/;

export function readOptions(args: readonly string[]): ImportOptions {
  const typed = parse(args);
  const { slug, name } = typed;
  if (!slug || !SLUG.test(slug)) {
    throw new ImportRefusal(
      `Indiquez l'école visée avec --slug, comme dans son adresse.\n${USAGE}`,
    );
  }
  if (!name) throw new ImportRefusal(`Indiquez le nom de cette école avec --name.\n${USAGE}`);
  return {
    slug,
    name,
    schoolYear: typed['school-year'] ? schoolYear(typed['school-year']) : null,
    defaultSex: typed['default-sex'] ? sex(typed['default-sex']) : null,
    accepted: acceptedGaps(typed.accept),
    apply: typed.apply,
    dataDir: typed.data || null,
  };
}

function parse(args: readonly string[]) {
  const text = { type: 'string', default: '' } as const;
  try {
    const { values } = parseArgs({
      args: [...args],
      options: {
        slug: text,
        name: text,
        'school-year': text,
        'default-sex': text,
        accept: text,
        data: text,
        apply: { type: 'boolean', default: false },
      },
    });
    const trimmed = (value: string) => value.trim();
    return {
      slug: trimmed(values.slug),
      name: trimmed(values.name),
      'school-year': trimmed(values['school-year']),
      'default-sex': trimmed(values['default-sex']),
      accept: trimmed(values.accept),
      data: trimmed(values.data),
      apply: values.apply,
    };
  } catch {
    // Node quotes what was typed, which may be a name.
    throw new ImportRefusal(`Option inconnue ou sans valeur.\n${USAGE}`);
  }
}

function schoolYear(text: string): string {
  const [, first, second] = SCHOOL_YEAR.exec(text) ?? [];
  if (Number(second) === Number(first) + 1) return text;
  throw new ImportRefusal('--school-year attend deux années qui se suivent : AAAA-AAAA.');
}

function sex(text: string): Sex {
  if (text === Sex.M || text === Sex.F) return text;
  throw new ImportRefusal('--default-sex attend M ou F.');
}

function acceptedGaps(text: string): Map<GapCode, number> {
  const items = text.split(',').filter((item) => item.trim() !== '');
  return new Map(
    items.map((item) => {
      const [, code = '', count] = ACCEPTED_GAP.exec(item.trim()) ?? [];
      if (isGapCode(code)) return [code, Number(count)];
      throw new ImportRefusal(
        '--accept attend les codes et les nombres donnés par la simulation : code:nombre,code:nombre.',
      );
    }),
  );
}
