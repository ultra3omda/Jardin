import type { UserRole } from '@/lib/auth/types';

/** The same parts as in the file the API makes (`users/export/what-it-holds.ts`). */
const FOR_EVERYBODY =
  'votre fiche et vos préférences, les messages que vous avez envoyés, vos notifications, vos connexions et vos dernières actions';

const FAMILY =
  'les enfants rattachés à votre compte, vos rendez-vous, les factures de vos enfants et leurs paiements';
const EMPLOYMENT = 'vos contrats, vos congés et vos fiches de paie';

const ELSEWHERE_FOR_A_PARENT =
  'Le dossier scolaire de vos enfants n’y figure pas : demandez-en une copie à l’établissement.';
const ELSEWHERE_FOR_THE_OTHERS =
  'Ce que vous avez saisi pour l’établissement n’y figure pas : demandez-en une copie à la direction.';

interface OwnDataText {
  holds: string;
  elsewhere?: string;
}

/** What somebody finds in the export of their data, and where the rest is asked for. */
export function ownDataText(role: UserRole): OwnDataText {
  if (role === 'PARENT') {
    return { holds: `${FAMILY}, ${FOR_EVERYBODY}`, elsewhere: ELSEWHERE_FOR_A_PARENT };
  }
  if (role === 'TEACHER' || role === 'STAFF') {
    return { holds: `${EMPLOYMENT}, ${FOR_EVERYBODY}`, elsewhere: ELSEWHERE_FOR_THE_OTHERS };
  }
  return { holds: FOR_EVERYBODY };
}
