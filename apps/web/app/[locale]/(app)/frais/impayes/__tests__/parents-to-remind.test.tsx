import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import type { Reminders } from '@/lib/api/fees';

import {
  close,
  confirm,
  LINA,
  LINA_NEXT,
  news,
  NOUR,
  open,
  REMIND,
  rowOf,
  said,
  sentTo,
} from './open-unpaid';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

afterEach(close);

describe('Parents to remind', () => {
  const NONE: Reminders['skipped'] = {
    recentlyReminded: 0,
    notDue: 0,
    left: 0,
  };
  const NOBODY: Reminders = {
    sent: 0,
    withoutPhone: 0,
    outOfReach: [],
    withoutParent: [],
    skipped: NONE,
  };
  async function remind(answer: Reminders | ReturnType<typeof refuseWith>) {
    const school = open(() => [LINA, LINA_NEXT, NOUR], { [`POST ${REMIND}`]: () => answer });
    const { user } = school;
    await rowOf(/Nour/);
    await user.click(screen.getByRole('checkbox', { name: 'Tout sélectionner' }));
    await user.click(screen.getByRole('button', { name: 'Relancer les parents' }));
    // Two pupils: three instalments are not three messages.
    expect(await screen.findByText('Relancer les parents de 2 élèves ?')).toBeInTheDocument();
    await confirm(user, 'Relancer les parents');
    return school;
  }

  it('are told once per pupil, and the page never says that a message has arrived', async () => {
    const { sent } = await remind({ ...NOBODY, sent: 2, withoutPhone: 1 });

    expect(await news()).toEqual([
      "Rappels en cours d'envoi aux parents de 2 élèves.",
      "Pas de SMS pour 1 d'entre eux : aucun numéro de téléphone n'est connu.",
    ]);
    expect(sentTo(sent, REMIND)).toEqual([{ installmentIds: ['n1', 'n2', 'n3'] }]);
    expect(document.body.textContent).not.toMatch(/envoyés?(?!\p{L})/u);
  });

  it('are not all reached: the direction reads which, and is led to each of them', async () => {
    const nour = { id: 's2', name: 'Nour Trabelsi' };
    await remind({ ...NOBODY, sent: 1, outOfReach: [nour] });

    const [sent, unreached] = await news();
    expect(sent).toBe("Rappel en cours d'envoi aux parents de 1 élève.");
    expect(unreached).toMatch(
      /^1 élève : rien n'arrive à ses parents, ni SMS, ni e-mail, ni notification\. .*Corrigez leur adresse e-mail dans « Parents », puis relancez-les, ou prévenez-les vous-même\.Nour Trabelsi/,
    );
    const link = screen.getByRole('link', { name: 'Nour Trabelsi (nouvel onglet)' });
    expect(link).toHaveAttribute('href', '/students/s2');
    // The other names would be lost with this page.
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('are not said to be reminded when nothing gets to any of them', async () => {
    const outOfReach = [
      { id: 's1', name: 'Lina Ben Ali' },
      { id: 's2', name: 'Nour Trabelsi' },
    ];
    await remind({ ...NOBODY, outOfReach });

    const [sent, unreached] = await news();
    expect(sent).toBe("Aucun rappel n'est parti.");
    expect(unreached).toMatch(/^2 élèves : rien n'arrive à leurs parents, /);
    expect(screen.getAllByRole('link', { name: /nouvel onglet/ })).toHaveLength(2);
  });

  it('are not all written to: the page says who was left out, and why', async () => {
    const lina = { id: 's1', name: 'Lina Ben Ali' };
    await remind({
      ...NOBODY,
      withoutParent: [lina],
      skipped: { ...NONE, recentlyReminded: 1 },
    });

    const LINK = 'Lina Ben Ali (nouvel onglet)';
    expect(await news()).toEqual([
      "Aucun rappel n'est parti.",
      `1 élève : aucun parent n'a de compte. Rattachez-en un depuis sa fiche.${LINK}`,
      LINK,
      '1 élève : un rappel est déjà parti il y a moins de 24 heures.',
    ]);
    // « Sa fiche » is one click away.
    expect(screen.getByRole('link', { name: LINK })).toHaveAttribute('href', '/students/s1');
  });

  it('are left alone when all is paid by then: the empty list does not hide the answer', async () => {
    let unpaid = [LINA];
    const { user } = open(() => unpaid, {
      [`POST ${REMIND}`]: () => {
        unpaid = [];
        return { ...NOBODY, skipped: { ...NONE, notDue: 1 } };
      },
    });
    await user.click(await screen.findByRole('checkbox', { name: /Lina/ }));
    await user.click(screen.getByRole('button', { name: 'Relancer les parents' }));
    await confirm(user, 'Relancer les parents');

    expect(await news()).toEqual([
      "Aucun rappel n'est parti.",
      "1 élève : plus rien n'est en retard.",
    ]);
    expect(screen.getByText('Aucune échéance en retard')).toBeInTheDocument();
  });

  it('are not reminded when the API does not answer: the question stays', async () => {
    await remind(refuseWith(503, 'UNAVAILABLE'));

    await waitFor(() => expect(said()).toHaveLength(1));
    expect(said()[0]).toMatch(/^Aucun rappel n'est parti\. /);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
