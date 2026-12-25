import type { ReactElement } from 'react';

import type { UserRole } from '@/lib/auth/types';
import type { Screen } from '@/lib/test-utils/render';
import { pupil, pupilRoutes, type fakeSchoolApi } from './fake-school-api';
import { pageOf, STAFF_ROUTES } from './staff-file';

/** What is written in a field or chosen in its list; `true` ticks a name. */
type Typed = string | true;

/** A sheet that sends something, and what it takes to send it. */
export interface SendingSheet {
  /** Its file, from the components of the app. */
  file: string;
  sheet: (onClose: () => void) => ReactElement;
  /** Something to press before the fields are there. */
  opener?: string;
  /** By the name of the field. */
  typed?: Record<string, Typed>;
  send: string;
  /** The request that leaves: `METHOD /path`. */
  sent: string;
  /** What it asks for before, beside what `SCHOOL` answers. */
  reads?: Parameters<typeof fakeSchoolApi>[0];
  /** The direction, unless told otherwise. */
  role?: UserRole;
}

export const CP_A = { id: 'cp', name: 'CP-A', level: 'CP', schoolYear: '2026-2027' };

/** The school all these sheets are opened in. */
export const SCHOOL: NonNullable<SendingSheet['reads']> = {
  ...pupilRoutes([pupil('lina', 'Lina', 'Ben Ali')]),
  ...STAFF_ROUTES,
  'GET /api/classes': () => pageOf(CP_A),
  'GET /api/subjects': () => pageOf({ id: 'arabic', name: 'Arabe' }),
  'GET /api/canteen/dishes': () => [],
};

/** The button that opens the list of a field: it says what is chosen after the name. */
const listOf = (screen: Screen, name: string) =>
  screen
    .allByRole('button')
    .map(({ props }) => String(props.accessibilityLabel))
    .find((label) => label.startsWith(`${name}. `));

/** Writes in a field, chooses in its list or ticks a name, as the field asks. */
export async function fillIn(screen: Screen, name: string, value: Typed): Promise<void> {
  if (value === true) return screen.press(name, 'checkbox');
  const list = listOf(screen, name);
  if (!list) return screen.type(name, value);
  await screen.press(list);
  await screen.press(value, 'radio');
}

/** What was written, chosen or ticked is still there. */
export function expectKept(screen: Screen, name: string, value: Typed): void {
  if (value === true) {
    expect(screen.byRole('checkbox', name).props.accessibilityState).toMatchObject({
      checked: true,
    });
    return;
  }
  const list = listOf(screen, name);
  if (list) expect(list).toBe(`${name}. ${value}`);
  else expect(screen.field(name).props.value).toBe(value);
}
