import {
  BookHeart,
  Bus,
  CalendarClock,
  Camera,
  ClipboardCheck,
  FileBadge,
  GraduationCap,
  HeartPulse,
  PencilLine,
  ReceiptText,
  Sparkles,
  TrendingUp,
  Utensils,
  type LucideIcon,
} from 'lucide-react';

import type { FigureId } from './figures';

/** A sign on its tint. The tint tells the subjects apart: it never says that all is well or not. */
export interface Look {
  icon: LucideIcon;
  tint: string;
}

/** What belongs together has the same tint, on the figures and on the shortcuts. */
export const TINTS = {
  presence: 'bg-category-1 text-category-1-ink',
  people: 'bg-category-2 text-category-2-ink',
  study: 'bg-category-3 text-category-3-ink',
  care: 'bg-category-4 text-category-4-ink',
  money: 'bg-category-5 text-category-5-ink',
  activity: 'bg-category-6 text-category-6-ink',
  family: 'bg-category-7 text-category-7-ink',
} as const;

/** A figure without an entry here does not compile: no card is ever left without its sign. */
export const FIGURE_LOOKS: Record<FigureId, Look> = {
  pupils: { icon: GraduationCap, tint: TINTS.people },
  ownPupils: { icon: GraduationCap, tint: TINTS.people },
  attendance: { icon: ClipboardCheck, tint: TINTS.presence },
  present: { icon: ClipboardCheck, tint: TINTS.presence },
  childAttendance: { icon: ClipboardCheck, tint: TINTS.presence },
  average: { icon: TrendingUp, tint: TINTS.study },
  newGrades: { icon: FileBadge, tint: TINTS.study },
  testsToGrade: { icon: PencilLine, tint: TINTS.study },
  lessons: { icon: CalendarClock, tint: TINTS.people },
  journal: { icon: BookHeart, tint: TINTS.family },
  photos: { icon: Camera, tint: TINTS.care },
  activities: { icon: Sparkles, tint: TINTS.activity },
  overdueInvoices: { icon: ReceiptText, tint: TINTS.money },
  amountDue: { icon: ReceiptText, tint: TINTS.money },
  meals: { icon: Utensils, tint: TINTS.money },
  buses: { icon: Bus, tint: TINTS.activity },
  infirmary: { icon: HeartPulse, tint: TINTS.care },
};
