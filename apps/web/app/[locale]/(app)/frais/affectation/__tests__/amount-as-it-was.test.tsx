import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { inMenu } from '@/lib/test-utils/row-menu';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes } from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import type { FeeAssignment } from '@/lib/api/fees';
import { inLocale } from '@/lib/test-utils/in-locale';
import { useToastStore } from '@/lib/ui/use-toast';

import { FeeAssignmentRows } from '../fee-assignment-rows';
import { FeeWindow, type Correction } from '../fee-window';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

/** A list of one line, with the window that corrects it. */
function OneLine({ owed }: { owed: FeeAssignment }) {
  const [asked, setAsked] = useState<Correction | null>(null);
  const list = { assignments: [owed] };
  return (
    <>
      <FeeAssignmentRows {...list} onAct={setAsked} />
      <FeeWindow {...list} asked={asked} onAsk={setAsked} onTakenBack={() => undefined} />
    </>
  );
}

/** Three instalments of 33.367, 33.367 and 33.366, which computers do not add up to 100.1. */
const OWED: FeeAssignment = {
  id: 'a1',
  studentId: 's1',
  studentName: 'Lina Ben Ali',
  studentLeft: false,
  classId: 'c1',
  className: 'CP A',
  feeTypeId: 'f1',
  feeName: 'Scolarité',
  schoolYear: '2026-2027',
  status: 'DUE',
  totalAmount: 100.1,
  paidAmount: 0,
  balance: 100.1,
  untrackedAdvance: 0,
  installments: [33.367, 33.367, 33.366].map((amount, index) => ({
    id: `e${index}`,
    label: `Tranche ${index + 1}`,
    dueDate: `2026-1${index}-05`,
    amount,
    left: amount,
    invoiceId: null,
  })),
};

/** Opens the window on what a pupil owes. `readAgain` is the list as it comes back meanwhile. */
async function open(owed: FeeAssignment, answer: () => unknown = () => owed) {
  const sent = fakeSchoolRoutes({ 'PATCH /api/billing/fee-assignments/a1': answer });
  const { rerender } = renderScreen(<OneLine owed={owed} />);
  await userEvent.click(await inMenu(userEvent, 'Modifier le montant'));
  const dialog = within(screen.getByRole('dialog'));
  const total = dialog.getByLabelText(/^Montant total/);
  return {
    sent,
    dialog,
    retype: async (amount: string) => {
      await userEvent.clear(total);
      await userEvent.type(total, amount);
    },
    readAgain: (now: FeeAssignment) => rerender(inLocale(<OneLine owed={now} />, 'fr')),
    save: () => userEvent.click(dialog.getByRole('button', { name: 'Enregistrer' })),
  };
}

const said = () => useToastStore.getState().toasts.map(({ message }) => message);

beforeEach(() => {
  signIn('SCHOOL_ADMIN');
  useToastStore.getState().clear();
});
afterEach(closeSchool);

const isClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

describe('An amount saved as it was', () => {
  it('sends nothing, and does not say that it changed', async () => {
    const { sent, save } = await open(OWED);

    await save();

    await isClosed();
    expect(sent).toEqual([]);
    expect(said()).toEqual([]);
  });

  it('sends nothing either when it is typed again', async () => {
    const { sent, save, retype } = await open(OWED);

    await retype('100,1');
    await save();

    await isClosed();
    expect(sent).toEqual([]);
  });

  it('does not take the place of the discount that a colleague gave meanwhile', async () => {
    const [first, second] = OWED.installments;
    const { sent, save, readAgain } = await open(OWED);

    readAgain({ ...OWED, totalAmount: 66.734, balance: 66.734, installments: [first!, second!] });
    await save();

    await isClosed();
    expect(sent).toEqual([]);
  });

  it('is sent after a try whose answer was lost: the other amount may be saved', async () => {
    let tries = 0;
    const { sent, save, retype, dialog } = await open(OWED, () => {
      tries += 1;
      if (tries === 1) throw new TypeError('Failed to fetch');
      return OWED;
    });
    await retype('80');
    await save();
    expect(await dialog.findByRole('alert')).toBeInTheDocument();

    await retype('100,1');
    await save();

    await isClosed();
    expect(sent.map(({ body }) => body)).toEqual([{ totalAmount: 80 }, { totalAmount: 100.1 }]);
  });

  it.each([
    ['an advance that was never asked for', { totalAmount: 150.1, untrackedAdvance: 50 }],
    ['the instalments that a fee never had', { installments: [] }],
  ])('puts %s back into the instalments', async (_missing, changes) => {
    const owed = { ...OWED, ...changes };
    const { sent, save } = await open(owed);

    await save();

    await isClosed();
    expect(sent.map(({ body }) => body)).toEqual([{ totalAmount: owed.totalAmount }]);
    expect(said()).toEqual(['Montant modifié.']);
  });
});
