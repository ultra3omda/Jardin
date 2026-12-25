import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { fakeSchoolRoutes, refuseWith } from '@/lib/api/__tests__/fake-school-routes';
import { useRouter } from '@/lib/api/__tests__/fake-navigation';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { useToastStore } from '@/lib/ui/use-toast';

import { WriteButton } from '../write-button';

vi.mock('@/i18n/routing', () => import('@/lib/api/__tests__/fake-navigation'));

const OPEN = 'POST /api/messaging/conversations';
const write = () => userEvent.click(screen.getByRole('button', { name: 'Écrire : Nadia Ben Ali' }));

beforeEach(() => {
  signIn('TEACHER');
  useRouter().push.mockClear();
  useToastStore.getState().clear();
});
afterEach(closeSchool);

it('leads to the conversation, opened when there was none', async () => {
  const sent = fakeSchoolRoutes({ [OPEN]: () => ({ id: 'c9' }) });
  renderScreen(<WriteButton to="nadia" name="Nadia Ben Ali" />);

  await write();

  await waitFor(() => expect(useRouter().push).toHaveBeenCalledWith('/messages/c9'));
  expect(sent[0]?.body).toEqual({ recipientUserId: 'nadia' });
});

it('does not take somebody away from the page they opened before the answer', async () => {
  let arrive: (conversation: { id: string }) => void = () => undefined;
  fakeSchoolRoutes({ [OPEN]: () => new Promise((resolve) => (arrive = resolve)) });
  const { unmount } = renderScreen(<WriteButton to="nadia" name="Nadia Ben Ali" />);
  await write();

  unmount();
  await act(async () => arrive({ id: 'c9' }));

  expect(useRouter().push).not.toHaveBeenCalled();
});

it('says why somebody cannot be written to', async () => {
  fakeSchoolRoutes({ [OPEN]: () => refuseWith(404, 'RECIPIENT_NOT_FOUND') });
  renderScreen(<WriteButton to="nadia" name="Nadia Ben Ali" />);

  await write();

  await waitFor(() =>
    expect(useToastStore.getState().toasts).toMatchObject([
      { message: 'Vous ne pouvez pas écrire à cette personne.' },
    ]),
  );
});
