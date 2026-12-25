/**
 * What an export lacks or contradicts. Each of them stops the import: whoever runs
 * it either corrects EducaKids, or accepts it by its code and its number.
 */
export const GAPS = {
  'unmatched-payments':
    'paiements dont l’élève n’est pas reconnu : non importés. Corrigez le nom dans EducaKids, ou créez dans Klasso la fiche de l’élève parti, puis importez de nouveau : saisis à la main, ils seraient comptés deux fois',
  'unreadable-payments': 'paiements illisibles : non importés, à corriger dans EducaKids',
  'vanished-payments':
    'paiements déjà importés que l’export ne contient plus (corrigés ou supprimés dans EducaKids) : ils restent dans Klasso, à annuler à la main',
  'cheque-dates':
    'chèques reçus plus d’un mois après la date écrite dessus : les deux colonnes de dates sont peut-être inversées',
  'unusable-pupils': 'lignes d’élèves incomplètes ou en double : non importées',
  'absent-pupils': 'élèves déjà importés que l’export ne contient plus : ils restent inscrits',
  'other-pupils': 'élèves de cette école qui ne viennent pas d’EducaKids : est-ce la bonne école ?',
  'unknown-sex':
    'élèves sans sexe dans EducaKids : non importés sans --default-sex, et à accepter au-delà de 5 % des élèves',
  'teacher-conflicts': 'enseignants à créer à la main : non importés',
  'empty-groups': 'groupes sans élève dans l’export : non créés',
  'deleted-classes': 'classes supprimées dans Klasso que l’export contient : créées de nouveau',
  'unverified-export': 'contrôles de l’export absents, ou en désaccord avec les fichiers',
} as const;

/** What somebody has to look at afterwards. None of them stops the import. */
export const NOTES = {
  'guessed-names': 'élèves dont la séparation du nom et du prénom est à vérifier',
  'default-sex': 'élèves enregistrés avec le sexe de --default-sex, à corriger',
  'sex-to-check':
    'élèves déjà importés dont EducaKids ne donne pas le sexe : celui de leur fiche est à vérifier',
  'unlikely-birth-dates': 'élèves dont la date de naissance est à vérifier',
  'same-identity': 'élèves de même nom et de même date de naissance sous deux numéros',
  'kept-by-hand': 'élèves modifiés dans Klasso, laissés ainsi',
  'left-in-klasso': 'élèves archivés ou sortis dans Klasso, laissés ainsi',
  'no-phone': 'élèves sans numéro de téléphone utilisable : sans compte parent',
  'shared-phones':
    'élèves dont le numéro sert aussi à une famille d’un autre nom : un compte parent pour chacune',
  'other-phones':
    'élèves dont le téléphone n’est plus le même dans EducaKids et chez leur parent : à vérifier',
  'closed-parents': 'élèves dont l’accès parent a été fermé dans Klasso : laissé fermé',
  'contact-only': 'élèves qui ont une adresse de contact mais pas de compte parent : à ouvrir',
  'parents-to-review':
    'comptes parents d’un import précédent qui réunissent peut-être plusieurs familles : à vérifier',
  'renamed-classes': 'groupes reconnus dans une classe d’un autre nom',
  'groups-without-educator': 'groupes sans éducatrice : à affecter dans Klasso',
  'teachers-without-address':
    'enseignants sans adresse e-mail à eux : ils ne peuvent pas se connecter',
  'duplicate-teachers': 'lignes d’enseignants en double, ignorées',
  'closed-teachers': 'enseignants dont le compte est fermé dans Klasso : laissé fermé',
  'absent-teachers':
    'enseignants d’un import précédent que l’export ne contient plus : à fermer s’ils sont partis',
  'other-class-payments': 'paiements rattachés à un élève qui a changé de groupe',
  'other-name-payments':
    'élèves dont un paiement déjà importé porte dans l’export un nom très proche : laissé ainsi',
  'identical-payments': 'paiements identiques en tout point : tous importés, à vérifier',
  'post-dated-cheques': 'chèques à encaisser après cet export, enregistrés comme payés',
  'earlier-payments': 'paiements déjà importés, hors de la période de cet export : laissés ainsi',
  'time-zone': 'fuseau horaire de l’école différent de celui de la Tunisie',
  'other-year': 'année scolaire donnée qui n’est pas celle de l’export, ou pas l’année en cours',
} as const;

export type GapCode = keyof typeof GAPS;
export type NoteCode = keyof typeof NOTES;

/** Something to report, and what it is about: a line, an id. Never a name nor a text of the export. */
export interface Remark {
  code: GapCode | NoteCode;
  item: string;
}

export function isGapCode(text: string): text is GapCode {
  return Object.hasOwn(GAPS, text);
}

export function remarksOn(code: Remark['code'], items: readonly string[]): Remark[] {
  return items.map((item) => ({ code, item }));
}

/** How a report names a pupil: the number EducaKids gave them. */
export function pupilRef(ekId: string): string {
  return `élève#${ekId}`;
}

/** A pupil the school entered by hand has no such number: their file in Klasso names them. */
export function fileRef({ ekId, id }: { ekId: string | null; id: string }): string {
  return ekId ? pupilRef(ekId) : `fiche ${id}`;
}

export function groupRef(groupId: string): string {
  return /^\d+$/.test(groupId) ? `groupe#${groupId}` : 'groupe sans numéro';
}
