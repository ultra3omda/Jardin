/**
 * What an export can lack or contradict. Each one stops the import: whoever runs it
 * either corrects EducaKids or accepts it by name, with the number that was shown.
 */
export const GAPS = {
  'unmatched-payments': 'paiements dont aucun élève n’est reconnu : ils ne sont pas importés',
  'unreadable-payments': 'paiements illisibles : ils ne sont pas importés',
  'vanished-payments':
    'paiements déjà importés que l’export ne contient plus : corrigés ou supprimés dans EducaKids, ils restent dans Klasso',
  'cheque-dates':
    'chèques reçus plus d’un mois après la date écrite dessus : les deux colonnes de dates sont peut-être inversées',
  'unusable-pupils': 'lignes d’élèves incomplètes ou en double : ces lignes ne sont pas importées',
  'absent-pupils': 'élèves déjà importés que l’export ne contient plus : ils restent inscrits',
  'other-pupils': 'élèves de cette école qui ne viennent pas d’EducaKids : est-ce la bonne école ?',
  'unknown-sex': 'élèves sans sexe dans EducaKids : ils reçoivent celui de --default-sex',
  'teacher-conflicts': 'enseignants à créer à la main : ils ne sont pas importés',
  'empty-groups': 'groupes sans aucun élève dans l’export : ils ne sont pas créés',
  'deleted-classes': 'classes supprimées dans Klasso : elles sont créées de nouveau',
  'unverified-export': 'contrôles de l’export absents ou en désaccord avec les fichiers',
} as const;

export type GapCode = keyof typeof GAPS;

export function isGapCode(text: string): text is GapCode {
  return Object.hasOwn(GAPS, text);
}
