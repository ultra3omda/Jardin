import type { PictoName } from '@/components/pictos/drawings';
import { TINTS } from '@/lib/dashboard/tints';

/** The sign of a domain of the menu, and its tint: each is found by its colour before its name. */
interface DomainLook {
  picto: PictoName;
  tint: string;
}

export const DOMAIN_LOOKS = {
  accueil: { picto: 'home', tint: TINTS.presence },
  mesEnfants: { picto: 'children', tint: TINTS.presence },
  scolarite: { picto: 'satchel', tint: TINTS.people },
  pedagogie: { picto: 'book', tint: TINTS.study },
  vieEcole: { picto: 'tree', tint: TINTS.activity },
  finance: { picto: 'coins', tint: TINTS.money },
  rh: { picto: 'badge', tint: TINTS.care },
  outils: { picto: 'box', tint: TINTS.office },
  communication: { picto: 'talk', tint: TINTS.family },
  parametres: { picto: 'sliders', tint: TINTS.office },
  compte: { picto: 'person', tint: TINTS.presence },
  plateforme: { picto: 'school', tint: TINTS.people },
  commercial: { picto: 'report', tint: TINTS.money },
  systeme: { picto: 'shield', tint: TINTS.study },
} satisfies Record<string, DomainLook>;

export type DomainId = keyof typeof DOMAIN_LOOKS;
