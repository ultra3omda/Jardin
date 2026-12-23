import { downloadCsv, toCsv, type CsvColumn } from '@/lib/ui/export-csv';

type ModelLine = readonly string[];

/** Headings the import reads (apps/api/src/students/import/import-columns.ts), with two examples. */
const MODEL: { heading: string; examples: ModelLine }[] = [
  { heading: 'Prénom', examples: ['Lina', 'Adam'] },
  { heading: 'Nom', examples: ['Exemple', 'Exemple'] },
  { heading: 'Date de naissance', examples: ['15/09/2020', '08/03/2019'] },
  { heading: 'Sexe', examples: ['F', 'M'] },
  { heading: 'Classe', examples: ['CP-A', 'CE1-B'] },
  { heading: 'Email parent', examples: ['parent1@exemple.tn', 'parent2@exemple.tn'] },
  { heading: 'Lien parent', examples: ['Mère', 'Père'] },
  { heading: 'Année scolaire', examples: ['', ''] },
  { heading: 'Nationalité', examples: ['TN', 'TN'] },
  { heading: 'Ville', examples: ['Tunis', 'Sousse'] },
  { heading: 'Pays', examples: ['TN', 'TN'] },
  { heading: 'Langue maternelle', examples: ['ar', 'ar'] },
  { heading: 'Frères et sœurs', examples: ['0', '2'] },
];

/** Hands over a file to fill in. */
export function downloadImportModel(): void {
  const columns: CsvColumn<number>[] = MODEL.map(({ heading, examples }) => ({
    header: heading,
    value: (line) => examples[line],
  }));
  downloadCsv('modele-eleves.csv', toCsv([0, 1], columns));
}
