import type { PictoName } from '@/components/pictos/drawings';

import type { FigureId } from './figures';
import { TINTS } from './tints';

/** A sign on its tint. The tint tells the subjects apart: it never says that all is well or not. */
export interface Look {
  picto: PictoName;
  tint: string;
}

/** A figure without an entry here does not compile: no card is ever left without its sign. */
export const FIGURE_LOOKS: Record<FigureId, Look> = {
  pupils: { picto: 'satchel', tint: TINTS.people },
  ownPupils: { picto: 'satchel', tint: TINTS.people },
  attendance: { picto: 'rollcall', tint: TINTS.presence },
  present: { picto: 'rollcall', tint: TINTS.presence },
  childAttendance: { picto: 'rollcall', tint: TINTS.presence },
  average: { picto: 'medal', tint: TINTS.study },
  newGrades: { picto: 'medal', tint: TINTS.study },
  testsToGrade: { picto: 'pencil', tint: TINTS.study },
  lessons: { picto: 'calendar', tint: TINTS.people },
  journal: { picto: 'journal', tint: TINTS.family },
  photos: { picto: 'camera', tint: TINTS.care },
  activities: { picto: 'palette', tint: TINTS.activity },
  overdueInvoices: { picto: 'invoice', tint: TINTS.money },
  amountDue: { picto: 'invoice', tint: TINTS.money },
  meals: { picto: 'meal', tint: TINTS.money },
  buses: { picto: 'bus', tint: TINTS.activity },
  infirmary: { picto: 'heart', tint: TINTS.care },
};
