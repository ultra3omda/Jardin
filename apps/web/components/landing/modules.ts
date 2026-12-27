import {
  BookHeart,
  BookOpenCheck,
  Bus,
  ClipboardCheck,
  FileBadge,
  GraduationCap,
  HeartPulse,
  IdCard,
  MessagesSquare,
  Users,
  Utensils,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { Messages } from 'next-intl';

type Texts = Messages['landing']['modules'];
export type ModuleName = keyof Texts['items'];
type GroupName = keyof Texts['groups'];

/** The sign of each module, the same in the rooms of the school and in the list. */
export const MODULE_ICONS: Record<ModuleName, LucideIcon> = {
  attendance: ClipboardCheck,
  grades: FileBadge,
  homework: BookOpenCheck,
  canteen: Utensils,
  transport: Bus,
  health: HeartPulse,
  parents: Users,
  journal: BookHeart,
  messages: MessagesSquare,
  students: GraduationCap,
  finance: Wallet,
  staff: IdCard,
};

interface ModuleGroup {
  name: GroupName;
  modules: readonly ModuleName[];
  /** The tint of the group: a category, not a status (design-system/klasso/MASTER.md § 4). */
  tint: { panel: string; ink: string };
}

/**
 * What a school can use today, by the moment or the person it serves. Each entry stands for
 * screens that exist in the back office (`lib/nav/menu.ts`): add one here only once its screens
 * are live.
 */
export const MODULE_GROUPS: readonly ModuleGroup[] = [
  {
    name: 'classroom',
    modules: ['attendance', 'grades', 'homework'],
    tint: { panel: 'bg-category-1', ink: 'text-category-1-ink' },
  },
  {
    name: 'day',
    modules: ['canteen', 'transport', 'health'],
    tint: { panel: 'bg-category-5', ink: 'text-category-5-ink' },
  },
  {
    name: 'families',
    modules: ['parents', 'journal', 'messages'],
    tint: { panel: 'bg-category-7', ink: 'text-category-7-ink' },
  },
  {
    name: 'office',
    modules: ['students', 'finance', 'staff'],
    tint: { panel: 'bg-category-2', ink: 'text-category-2-ink' },
  },
];

export const MODULE_COUNT = MODULE_GROUPS.flatMap(({ modules }) => modules).length;
