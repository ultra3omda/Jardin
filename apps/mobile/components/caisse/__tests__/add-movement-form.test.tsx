/** What is said of a movement of the cash desk must not be read as said of the next one. */
jest.mock('expo-secure-store', () => jest.requireActual('@/lib/test-utils/memory-secure-store'));

import { json, networkDown } from '@/lib/test-utils/fake-api';
import type { Screen } from '@/lib/test-utils/render';
import { DIRECTION, openFor, type Routes } from '@/__tests__/support/in-language';
import { AddMovementForm } from '../add-movement-form';

const ADDED = 'Mouvement ajouté.';
const UNKNOWN = 'Nous ne savons pas si le mouvement est ajouté.';

/** The form once a movement was sent, and answered by `answer`. */
async function afterOne(answer: Routes[string]) {
  const screen = await openFor(
    { language: 'fr', user: DIRECTION },
    <AddMovementForm sessionId="cash-1" />,
    { 'POST /api/cash-register/cash-1/movements': answer },
  );
  await screen.type('Montant (TND)', '7,25');
  await screen.type('Libellé', 'Craies');
  await screen.press('Ajouter le mouvement');
  return screen;
}

describe('a movement that was added', () => {
  it.each<[string, (screen: Screen) => Promise<unknown>]>([
    ['its amount is typed', (screen) => screen.type('Montant (TND)', '5')],
    ['its label is typed', (screen) => screen.type('Libellé', 'Colle')],
    ['it is a payout', (screen) => screen.press('Décaissement', 'tab')],
    ['it is sent with nothing in it', (screen) => screen.press('Ajouter le mouvement')],
  ])('is no longer spoken of once the next one begins: %s', async (_how, begin) => {
    const screen = await afterOne(() => json(201, {}));
    expect(screen.shows(ADDED)).toBe(true);

    await begin(screen);

    expect(screen.shows(ADDED)).toBe(false);
  });

  it('is not spoken of again when what was typed is erased', async () => {
    const screen = await afterOne(() => json(201, {}));

    await screen.type('Libellé', 'Colle');
    await screen.type('Libellé', '');

    expect(screen.shows(ADDED)).toBe(false);
  });
});

it('keeps saying that nobody knows whether a movement was added, while it is corrected', async () => {
  const screen = await afterOne(networkDown);

  await screen.type('Libellé', 'Craies blanches');

  expect(screen.shows(UNKNOWN)).toBe(true);
});
