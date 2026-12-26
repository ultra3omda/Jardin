import type { Messages } from 'next-intl';

type Texts = Messages['landing']['modules'];
type ModuleName = keyof Texts['items'];
type GroupName = keyof Texts['groups'];

/**
 * What a school can use today, by the moment or the person it serves. Each entry stands for
 * screens that exist in the back office (`lib/nav/menu.ts`): add one here only once its screens
 * are live.
 */
export const MODULE_GROUPS: ReadonlyArray<{ name: GroupName; modules: readonly ModuleName[] }> = [
  { name: 'classroom', modules: ['attendance', 'grades', 'homework'] },
  { name: 'day', modules: ['canteen', 'transport', 'health'] },
  { name: 'families', modules: ['parents', 'journal', 'messages'] },
  { name: 'office', modules: ['students', 'finance', 'staff'] },
];

export const MODULE_COUNT = MODULE_GROUPS.flatMap(({ modules }) => modules).length;
