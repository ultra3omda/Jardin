import {
  Bus,
  ClipboardCheck,
  GraduationCap,
  Heart,
  IdCard,
  MessagesSquare,
  NotebookPen,
  Receipt,
  Smile,
  Stethoscope,
  Users,
  Utensils,
  type LucideIcon,
} from 'lucide-react';

/**
 * What a school can use today. Each entry stands for screens that exist in the back office
 * (`lib/nav/menu.ts`): add one here only once its screens are live.
 */
export const MODULES: ReadonlyArray<{ key: string; icon: LucideIcon }> = [
  { key: 'students', icon: Users },
  { key: 'attendance', icon: ClipboardCheck },
  { key: 'grades', icon: GraduationCap },
  { key: 'homework', icon: NotebookPen },
  { key: 'journal', icon: Smile },
  { key: 'parents', icon: Heart },
  { key: 'messages', icon: MessagesSquare },
  { key: 'finance', icon: Receipt },
  { key: 'canteen', icon: Utensils },
  { key: 'transport', icon: Bus },
  { key: 'health', icon: Stethoscope },
  { key: 'staff', icon: IdCard },
];
