import { fireEvent, screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { expect } from 'vitest';

import { pupil } from '@/lib/api/__tests__/fake-school-api';
import type { SentRequest } from '@/lib/api/__tests__/fake-school-routes';
import type { UserRole } from '@/lib/auth/types';

/** What is written or chosen in a field; `true` ticks a box. */
type Typed = string | true | File;

/** A window that sends something, and what it takes to send it. */
export interface SendingWindow {
  /** Its file, from the pages of the back-office or from the root of the site. */
  file: string;
  /** Shows it. Its page shows it itself when `opener` names the button that asks for it. */
  window: (onClose: () => void) => ReactElement;
  opener?: string | RegExp;
  /** By the name of the field. */
  typed?: Record<string, Typed>;
  send: string;
  /** The request that leaves: `METHOD /path`. */
  sent: string;
  /** What it asks for before, beside what `SCHOOL` answers. */
  reads?: Record<string, (request: SentRequest) => unknown>;
  /** The direction, unless told otherwise. */
  role?: UserRole;
}

const all = <T,>(...items: T[]) => ({ items, total: items.length, page: 1, pageSize: 25 });

/** The school all these windows are opened in. */
export const SCHOOL: NonNullable<SendingWindow['reads']> = {
  'GET /api/students/directory': () => all(pupil('s1', 'Lina', 'Ben Ali')),
  'GET /api/classes': () =>
    all({ id: 'c1', name: 'CP-A', level: 'CP', schoolYear: '2026-2027', teachers: [] }),
  'GET /api/subjects': () =>
    all({ id: 'm1', name: 'Arabe', emoji: null, coefficient: 2, levels: [] }),
  'GET /api/grade-periods': () =>
    all({
      id: 't1',
      name: 'Trimestre 1',
      schoolYear: '2026-2027',
      startDate: '2026-09-15T00:00:00.000Z',
      endDate: '2026-12-31T00:00:00.000Z',
      isClosed: false,
    }),
  'GET /api/canteen/dishes': () => [],
};

const dialog = () => within(screen.getByRole('dialog'));

/** Writes in a field, chooses in a list, ticks a box or gives a file, as the field asks. */
export async function fillIn(user: UserEvent, name: string, value: Typed): Promise<void> {
  const field = await dialog().findByLabelText(name);
  if (value instanceof File) return user.upload(field, value);
  if (value === true) return user.click(field);
  if (field instanceof HTMLSelectElement) {
    return user.selectOptions(field, await within(field).findByRole('option', { name: value }));
  }
  if (field instanceof HTMLButtonElement) {
    await user.click(field);
    await user.type(dialog().getByRole('combobox', { name: /^Rechercher/ }), value);
    return user.click(await dialog().findByRole('option', { name: new RegExp(value) }));
  }
  fireEvent.change(field, { target: { value } });
}

/** What was written or chosen is still in the field. */
export function expectKept(name: string, value: Typed): void {
  if (value instanceof File) {
    expect(dialog().getByText(value.name)).toBeInTheDocument();
    return;
  }
  const field = dialog().getByLabelText(name);
  if (value === true) expect(field).toBeChecked();
  else if (field instanceof HTMLButtonElement) expect(field).toHaveTextContent(value);
  else expect(field).toHaveDisplayValue(value);
}
