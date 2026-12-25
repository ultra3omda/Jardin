import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CreateInviteModal } from '@/app/[locale]/(app)/admin/invite-tokens/_components/create-invite-modal';
import { CreateAccountDialog } from '@/components/accounts/create-account-dialog';
import { InviteDirectorDialog } from '@/components/admin/invite-director-dialog';
import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes } from '@/lib/api/__tests__/fake-school-routes';
import { renderScreen } from '@/lib/api/__tests__/render-screen';

const LINK = 'https://klasso.test/register?token=t';
const invitation = {
  id: 'i1',
  url: LINK,
  invitedEmail: 'nour@ecole.example',
  expiresAt: '2026-12-30T08:00:00.000Z',
  emailSent: true,
};
const account = {
  id: 'nour',
  firstName: 'Nour',
  lastName: 'Ayari',
  email: 'nour@ecole.example',
  tempPassword: 'x7-K2',
};

type Window = (answer: Promise<never>, onClose: () => void) => ReactElement;

/** The windows that end with something the server gives only once. */
const WINDOWS: [name: string, open: Window, send: RegExp, given: string][] = [
  [
    'the password of a new account',
    (answer, onClose) => (
      <CreateAccountDialog
        title="Nouvel enseignant"
        create={() => answer}
        refresh="teachers"
        onClose={onClose}
      />
    ),
    /^Créer/,
    account.tempPassword,
  ],
  [
    'the link that opens a school',
    (_answer, onClose) => <CreateInviteModal onClose={onClose} />,
    /^Créer l'invitation/,
    LINK,
  ],
  [
    'the link of a director',
    (answer, onClose) => (
      <InviteDirectorDialog
        title="Inviter la direction"
        description="Elle choisira son mot de passe."
        send={() => answer}
        onSent={() => {}}
        onClose={onClose}
      />
    ),
    /^Envoyer l'invitation/,
    LINK,
  ],
];

/** Fills what the three forms ask for. */
async function fill(user: ReturnType<typeof userEvent.setup>) {
  for (const field of screen.getAllByRole('textbox')) {
    const isEmail = field.getAttribute('type') === 'email';
    await user.type(field, isEmail ? 'nour@ecole.example' : 'Nour');
  }
}

beforeEach(() => signIn('SCHOOL_ADMIN'));
afterEach(closeSchool);

describe.each(WINDOWS)('%s', (_name, open, send, given) => {
  it('cannot be missed: nothing closes the window while the server answers', async () => {
    let answer: (value: unknown) => void = () => undefined;
    const pending = new Promise<unknown>((resolve) => (answer = resolve));
    fakeSchoolRoutes({ 'POST /api/admin/invite-tokens': () => pending });
    const onClose = vi.fn();
    const user = userEvent.setup();
    renderScreen(open(pending as Promise<never>, onClose));

    await fill(user);
    await user.click(screen.getByRole('button', { name: send }));
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('dialog'));
    expect(screen.getByRole('button', { name: 'Fermer la fenêtre' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Annuler' })).toBeDisabled();
    expect(onClose).not.toHaveBeenCalled();

    answer({ ...invitation, ...account });
    await waitFor(() => expect(document.body.innerHTML).toContain(given));
  });
});
