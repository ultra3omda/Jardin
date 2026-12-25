import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { closeSchool } from '@/lib/api/__tests__/fake-school-api';
import { useToastStore } from '@/lib/ui/use-toast';

import { ASSIGN, bodies, CHECK, choose, go, open, PREVIEW, pupil, said } from './giving-a-fee';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

afterEach(() => {
  closeSchool();
  useToastStore.getState().clear();
  vi.clearAllMocks();
});

describe('Some of the pupils left out', () => {
  const numbered = (rank: number) => ({ name: `Élève numéro ${rank}` });

  it('who are then neither counted nor given the fee', async () => {
    const { user, sent } = open({ [`POST ${ASSIGN}`]: () => ({ created: 23 }) });
    await choose(user, 'f1', 'c1');
    await go(user);
    expect(await screen.findByRole('group', { name: 'Élèves (25 sur 25)' })).toBeVisible();

    await user.click(screen.getByRole('checkbox', numbered(2)));
    await user.click(screen.getByRole('checkbox', numbered(25)));

    expect(screen.getByRole('group', { name: 'Élèves (23 sur 25)' })).toBeVisible();
    expect(screen.getByText(/^23 élèves, 10 échéances/)).toBeInTheDocument();
    expect(screen.getByText(/^Total à encaisser : 18.400,000.TND$/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Affecter le frais' }));
    await waitFor(() => expect(said()).toEqual(['Frais affecté à 23 élèves.']));
    const others = PREVIEW.students.map(({ id }) => id).filter((id) => !['s1', 's24'].includes(id));
    expect(bodies(sent, ASSIGN)).toEqual([expect.objectContaining({ studentIds: others })]);
  });

  it('down to a single one, but not to nobody', async () => {
    const { user, sent } = open({ [`POST ${ASSIGN}`]: () => ({ created: 1 }) });
    await choose(user, 'f1', 'c1');
    await go(user);

    await user.click(await screen.findByRole('button', { name: 'Tout décocher' }));

    expect(screen.getByText('Choisissez au moins un élève.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Affecter le frais' })).toBeDisabled();
    await user.click(screen.getByRole('checkbox', numbered(7)));
    expect(screen.getByText(/^1 élève, 10 échéances/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Affecter le frais' }));
    await waitFor(() => expect(bodies(sent, ASSIGN)).toHaveLength(1));
    expect(bodies(sent, ASSIGN)[0]).toMatchObject({ studentIds: ['s6'] });
  });

  it('who stay out while the other choices are corrected, for this fee only', async () => {
    const { user } = open();
    await choose(user, 'f1', 'c1');
    await go(user);
    await user.click(await screen.findByRole('checkbox', numbered(3)));

    await user.click(screen.getByRole('button', { name: 'Modifier ces choix' }));
    await go(user);

    expect(await screen.findByRole('group', { name: 'Élèves (24 sur 25)' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Modifier ces choix' }));
    await choose(user, 'f2');
    await go(user);
    expect(await screen.findByRole('group', { name: 'Élèves (25 sur 25)' })).toBeVisible();
    await user.click(screen.getByRole('checkbox', { name: 'Élève numéro 5, CP A' }));

    await user.click(screen.getByRole('button', { name: 'Modifier ces choix' }));
    await choose(user, 'f1', 'c1');
    await go(user);
    expect(await screen.findByRole('group', { name: 'Élèves (24 sur 25)' })).toBeVisible();
    expect(screen.getByRole('checkbox', numbered(3))).not.toBeChecked();
    expect(screen.getByRole('checkbox', numbered(5))).toBeChecked();
  });

  it('who stay out when some of another class are left out too', async () => {
    const others = [pupil('t1', 'Lina Ben Ali', 'CP B'), pupil('t2', 'Nour Trabelsi', 'CP B')];
    const { user } = open({
      [`POST ${CHECK}`]: ({ body }) =>
        (body as { classId: string }).classId === 'c2' ? { ...PREVIEW, students: others } : PREVIEW,
    });
    const showClass = async (classId: string) => {
      await choose(user, 'f1', classId);
      await go(user);
    };
    const correct = () => user.click(screen.getByRole('button', { name: 'Modifier ces choix' }));
    await showClass('c1');
    await user.click(await screen.findByRole('checkbox', numbered(2)));
    await user.click(screen.getByRole('checkbox', numbered(3)));
    await correct();
    await showClass('c2');
    await user.click(await screen.findByRole('checkbox', { name: 'Nour Trabelsi' }));
    await correct();

    await showClass('c1');

    expect(await screen.findByRole('group', { name: 'Élèves (23 sur 25)' })).toBeVisible();
    expect(screen.getByRole('checkbox', numbered(2))).not.toBeChecked();
    await correct();
    await showClass('c2');
    expect(await screen.findByRole('group', { name: 'Élèves (1 sur 2)' })).toBeVisible();
  });

  it('and none of them can be changed while the fee is being given', async () => {
    let answer = (_: unknown) => {};
    const { user } = open({
      [`POST ${ASSIGN}`]: () => new Promise((resolve) => (answer = resolve)),
    });
    await choose(user, 'f1', 'c1');
    await go(user);
    await user.click(await screen.findByRole('button', { name: 'Affecter le frais' }));

    expect(screen.getByRole('checkbox', numbered(1))).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Tout décocher' })).toBeDisabled();
    answer({ created: 25 });
    await waitFor(() => expect(said()).toHaveLength(1));
  });
});
