import { Modal } from 'react-native';

import { NewAccountSheet } from '@/components/accounts/new-account-sheet';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, type Screen } from '@/lib/test-utils/render';
import { fakeSchoolApi, signIn } from './support/fake-school-api';
import { RENDER_TIMEOUT_MS } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

const AMEL = {
  id: 'amel',
  firstName: 'Amel',
  lastName: 'Ben Salah',
  email: 'amel@school.test',
  hasAccess: true,
};
const windowOf = (screen: Screen) => screen.root.findByType(Modal);

async function openForm(answer: () => unknown) {
  fakeSchoolApi({ 'POST /api/users/teachers': answer });
  const onClose = jest.fn();
  const screen = await render(
    <WithQueries>
      <NewAccountSheet kind="teachers" onClose={onClose} />
    </WithQueries>,
  );
  await screen.type('Prénom', AMEL.firstName);
  await screen.type('Nom', AMEL.lastName);
  await screen.type('E-mail', AMEL.email);
  return { screen, onClose };
}

beforeEach(() => signIn('SCHOOL_ADMIN'));

describe('The password of a new account', () => {
  it('takes the place of the form: an iPhone opens no window while another one closes', async () => {
    const { screen } = await openForm(() => ({ ...AMEL, tempPassword: 'Jasmin-4821' }));
    const form = windowOf(screen);

    await screen.press('Créer');

    expect(screen.shows('Jasmin-4821')).toBe(true);
    expect(windowOf(screen)).toBe(form);
  });

  it('cannot be missed by closing the window too early', async () => {
    let create = (_: unknown): void => undefined;
    const { screen, onClose } = await openForm(() => new Promise((resolve) => (create = resolve)));
    await screen.press('Créer');

    for (const button of ['Fermer', 'Annuler']) {
      const { accessibilityState } = screen.byRole('button', button).props;
      expect(accessibilityState).toMatchObject({ disabled: true });
    }
    (windowOf(screen).props as { onRequestClose: () => void }).onRequestClose();
    expect(onClose).not.toHaveBeenCalled();

    await screen.run(() => create({ ...AMEL, tempPassword: 'Jasmin-4821' }));
    await screen.press("J'ai noté le mot de passe");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('A new employee without access to Klasso', () => {
  const open = async () => {
    const calls = fakeSchoolApi({
      'POST /api/users/staff': () => ({ ...AMEL, hasAccess: false }),
    });
    const screen = await render(
      <WithQueries>
        <NewAccountSheet kind="staff" onClose={jest.fn()} />
      </WithQueries>,
    );
    await screen.type('Prénom', AMEL.firstName);
    await screen.type('Nom', AMEL.lastName);
    return { calls, screen };
  };

  it('is asked for no address, and gets no password', async () => {
    const { calls, screen } = await open();

    await screen.press('Donner accès à Klasso', 'checkbox');
    expect(screen.shows('E-mail')).toBe(false);
    await screen.press('Créer');

    expect(calls.at(-1)).toMatchObject({
      route: 'POST /api/users/staff',
      body: { firstName: 'Amel', lastName: 'Ben Salah', hasAccess: false },
    });
    expect(screen.shows('Employé ajouté')).toBe(true);
    expect(screen.shows('Mot de passe temporaire')).toBe(false);
  });

  it('is not what an address left out means', async () => {
    const { calls, screen } = await open();

    await screen.press('Créer');

    expect(calls).toEqual([]);
  });
});
