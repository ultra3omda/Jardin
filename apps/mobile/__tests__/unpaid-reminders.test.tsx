/** The parents reminded of what is late, from a phone: who is written to, and who is not. */
jest.mock('expo-router', () => jest.requireActual('@/lib/test-utils/expo-router-mock'));
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));
jest.mock('expo-notifications', () => ({ setNotificationHandler: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

import { StyleSheet, type ViewStyle } from 'react-native';

import { router, visit } from '@/lib/test-utils/expo-router-mock';
import { json } from '@/lib/test-utils/fake-api';
import type { Screen } from '@/lib/test-utils/render';
import { backToFrench } from './support/in-language';
import {
  LINA,
  REFUSED,
  REMIND,
  UNPAID,
  buttons,
  instalment,
  listening,
  open,
  reminders,
  tick,
  ticked,
} from './support/unpaid-page';

const NOUR = { id: 'nour', name: 'Nour Trabelsi' };
const SAMI = { id: 'sami', name: 'Sami Gharbi' };
const YASSINE = { id: 'yassine', name: 'Yassine Ayari' };

/** Asked for everybody in the list. */
async function remind(screen: Screen): Promise<void> {
  await tick(screen, 'Tout sélectionner');
  await screen.press('Relancer les parents');
  await screen.pressInDialog('Relancer');
}

beforeEach(() => visit('/manage/unpaid'));
afterEach(backToFrench);

describe('reminding the parents', () => {
  it('asks first, then says to how many families it is writing', async () => {
    const { sent, route } = listening(() => reminders({ sent: 2 }));
    const screen = await open({ [REMIND]: route });

    await tick(screen, 'Tout sélectionner');
    await screen.press('Relancer les parents');
    expect(screen.shows('Relancer les parents de 2 enfants ?')).toBe(true);
    expect(screen.shows('Chaque parent reçoit un seul message par enfant')).toBe(true);
    expect(sent).toEqual([]);

    await screen.pressInDialog('Relancer');
    expect(sent).toEqual([{ installmentIds: ['u1', 'u2'] }]);
    expect(screen.byRole('alert')).toBeTruthy();
    expect(screen.shows("Rappels en cours d'envoi aux parents de 2 enfants.")).toBe(true);
    expect(ticked(screen)).toEqual([false, false, false]);
  });

  it('leaves on an invoice what it speaks of, ready to be paid', async () => {
    let invoiceId: string | null = null;
    const screen = await open({
      [UNPAID]: () => json(200, [{ ...LINA, invoiceId }]),
      [REMIND]: () => {
        invoiceId = 'invoice-1';
        return reminders({ sent: 1 });
      },
    });

    await tick(screen, 'Lina');
    await screen.press('Relancer les parents');
    await screen.pressInDialog('Relancer');
    await tick(screen, 'Lina');

    expect(buttons(screen)).not.toContain('Facturer');
    expect(buttons(screen)).toContain('Encaisser un paiement');
    expect(screen.shows("Rappel en cours d'envoi")).toBe(false);
  });

  it('counts a child once, however many instalments are late', async () => {
    const again = instalment('u4', 'Lina Ben Ali', { studentId: 'u1', label: 'Octobre' });
    const screen = await open({ [UNPAID]: () => json(200, [LINA, again]) });

    await tick(screen, 'Tout sélectionner');
    await screen.press('Relancer les parents');

    expect(screen.shows('Relancer les parents de 1 enfant ?')).toBe(true);
  });

  it('says it in full above a long list, which would squeeze it to nothing', async () => {
    const screen = await open({ [REMIND]: () => reminders({ sent: 2 }) });

    await remind(screen);
    let frame: ReturnType<Screen['byRole']>['parent'] = screen.byRole('alert');
    while (frame && !frame.props.contentContainerStyle) frame = frame.parent;

    expect(StyleSheet.flatten(frame?.props.style as ViewStyle)).toMatchObject({ flexShrink: 0 });
  });

  it('says who gets no SMS, who was left out and why, then whom to see to', async () => {
    const screen = await open({
      [REMIND]: () =>
        reminders({
          sent: 5,
          withoutPhone: 2,
          outOfReach: [NOUR, SAMI],
          withoutParent: [YASSINE],
          skipped: { recentlyReminded: 3, left: 1 },
        }),
    });

    await remind(screen);

    const news = [
      "Rappels en cours d'envoi aux parents de 5 enfants.",
      "Pas de SMS pour 2 d'entre eux : aucun numéro de téléphone n'est connu.",
      '3 enfants : un rappel est déjà parti il y a moins de 24 heures.',
      '1 enfant parti : ses parents ne reçoivent plus de messages.',
    ];
    const said = screen.texts();
    const first = said.indexOf(news.join('\n'));
    // Each name follows the sentence that asks to see to them.
    expect(said.slice(first + 1, first + 6)).toEqual([
      "1 enfant : aucun parent n'a de compte. Rattachez-en un sur le site web, depuis sa fiche.",
      'Yassine Ayari',
      "2 enfants : rien n'arrive à leurs parents, ni SMS, ni e-mail, ni notification. Ils ne verront ce rappel qu'en ouvrant Klasso. Corrigez leur adresse e-mail sur le site web, dans « Parents », puis relancez-les, ou prévenez-les vous-même.",
      'Nour Trabelsi',
      'Sami Gharbi',
    ]);

    await screen.press('Yassine Ayari', 'link');
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/(app)/students/[id]',
      params: { id: 'yassine' },
    });
  });

  it('names those whom nothing gets to, and leads to the page of each', async () => {
    const screen = await open({
      [REMIND]: () => reminders({ sent: 0, outOfReach: [NOUR, SAMI] }),
    });

    await remind(screen);

    expect(screen.shows("Aucun rappel n'est parti.")).toBe(true);
    expect(screen.shows("2 enfants : rien n'arrive")).toBe(true);
    expect(screen.allByRole('link')).toHaveLength(2);
    expect(screen.allByRole('link', 'Nour Trabelsi')).toHaveLength(1);

    await screen.press('Sami Gharbi', 'link');
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/(app)/students/[id]',
      params: { id: 'sami' },
    });
  });

  it('never says that a reminder has gone when none has', async () => {
    const screen = await open({
      [REMIND]: () => reminders({ sent: 0, skipped: { recentlyReminded: 1 } }),
    });

    await tick(screen, 'Lina');
    await screen.press('Relancer les parents');
    await screen.pressInDialog('Relancer');

    expect(screen.texts()).toContain(
      "Aucun rappel n'est parti.\n1 enfant : un rappel est déjà parti il y a moins de 24 heures.",
    );
  });

  it('says why it was refused, and keeps what was ticked', async () => {
    const screen = await open({ [REMIND]: REFUSED });

    await tick(screen, 'Lina');
    await screen.press('Relancer les parents');
    await screen.pressInDialog('Relancer');
    expect(screen.shows("Aucun rappel n'est parti. La raison du refus.")).toBe(true);

    await screen.press('Annuler');
    expect(ticked(screen)).toEqual([false, true, false]);
  });
});
