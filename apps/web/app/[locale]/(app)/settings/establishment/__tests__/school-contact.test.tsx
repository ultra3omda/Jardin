import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Toaster } from '@/components/ui/toaster';
import { closeSchool, fakeSchoolApi, refuse, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { readsInArabic } from '@/lib/test-utils/in-arabic';
import { useToastStore } from '@/lib/ui/use-toast';

import { SchoolContact } from '../school-contact';

const CONTACT = '/api/admin/tenant/contact';
const known = {
  address: '12 rue des Jasmins',
  phone: '74 000 000',
  contactEmail: null,
  taxId: null,
};

function open(
  then: (sent: object) => unknown = (sent) => ({ ...known, ...sent }),
  read: () => object = () => known,
) {
  const sent: object[] = [];
  fakeSchoolApi({
    [CONTACT]: (_url, init) => {
      if (init?.method !== 'PATCH') return read();
      const changes = JSON.parse(String(init.body)) as object;
      sent.push(changes);
      return then(changes);
    },
  });
  renderScreen(
    <>
      <SchoolContact />
      <Toaster />
    </>,
  );
  return sent;
}

const save = async () =>
  userEvent.click(screen.getByRole('button', { name: 'Enregistrer les coordonnées' }));

beforeEach(() => {
  signIn('SCHOOL_ADMIN');
  useToastStore.getState().clear();
});
afterEach(closeSchool);

describe('how to reach the school, as its invoices say it', () => {
  it('is filled with what is known, and only sends what changed', async () => {
    const sent = open();
    expect(await screen.findByLabelText('Adresse')).toHaveValue('12 rue des Jasmins');

    await userEvent.clear(screen.getByLabelText('Téléphone'));
    await userEvent.type(screen.getByLabelText('Matricule fiscal'), '1234567A/M/000');
    await save();

    expect(await screen.findByText('Coordonnées enregistrées.')).toBeInTheDocument();
    expect(sent).toEqual([{ phone: '', taxId: '1234567A/M/000' }]);
  });

  it('compares with what was saved last, not with what was loaded first', async () => {
    const sent = open();
    await userEvent.type(await screen.findByLabelText('Matricule fiscal'), '12');
    await save();
    await waitFor(() => expect(sent).toHaveLength(1));
    await screen.findByText('Coordonnées enregistrées.');

    await userEvent.clear(screen.getByLabelText('Matricule fiscal'));
    await save();
    await waitFor(() => expect(sent).toEqual([{ taxId: '12' }, { taxId: '' }]));
  });

  it('does not put back what a colleague changed while the page was open', async () => {
    let stored = known;
    const read = vi.fn(() => stored);
    const sent = open(undefined, read);
    await userEvent.type(await screen.findByLabelText('Matricule fiscal'), '12');

    stored = { ...known, phone: '74 111 111' };
    act(() => void window.dispatchEvent(new Event('visibilitychange')));
    await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    await save();

    expect(await screen.findByText('Coordonnées enregistrées.')).toBeInTheDocument();
    expect(sent).toEqual([{ taxId: '12' }]);
  });

  it('keeps what is typed while the rest is being saved, and does not say that it is', async () => {
    let answer = () => {};
    const answered = new Promise<void>((resolve) => (answer = resolve));
    const sent = open((changes) => answered.then(() => ({ ...known, ...changes })));
    await userEvent.type(await screen.findByLabelText('Matricule fiscal'), '12');
    await save();
    await userEvent.type(screen.getByLabelText('E-mail'), 'ecole@example.com');
    answer();

    // The button keeps its name and turns while it saves: it is no longer busy once answered.
    const button = screen.getByRole('button', { name: 'Enregistrer les coordonnées' });
    await waitFor(() => expect(button).not.toHaveAttribute('aria-busy'));
    expect(button).toBeEnabled();
    expect(screen.getByLabelText('E-mail')).toHaveValue('ecole@example.com');
    expect(screen.queryByText('Coordonnées enregistrées.')).not.toBeInTheDocument();
    await save();
    await screen.findByText('Coordonnées enregistrées.');
    expect(sent).toEqual([{ taxId: '12' }, { contactEmail: 'ecole@example.com' }]);
  });

  it('has nothing to save until something is typed', async () => {
    open();
    await screen.findByLabelText('Adresse');
    const button = screen.getByRole('button', { name: 'Enregistrer les coordonnées' });
    expect(button).toBeDisabled();

    await userEvent.type(screen.getByLabelText('Matricule fiscal'), '1');

    expect(button).toBeEnabled();
  });

  it('is not sent with an address that is not one', async () => {
    const sent = open();
    await userEvent.type(await screen.findByLabelText('E-mail'), 'contact');
    await save();

    await waitFor(() =>
      expect(screen.getByLabelText('E-mail')).toHaveAttribute('aria-invalid', 'true'),
    );
    expect(sent).toEqual([]);
  });

  it('says beside the button that it is not saved, and keeps what was typed', async () => {
    open(() => refuse(503));
    await userEvent.type(await screen.findByLabelText('Matricule fiscal'), '12');
    await save();

    expect(
      await screen.findByText('Les coordonnées ne sont pas enregistrées.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Matricule fiscal')).toHaveValue('12');
  });

  it('is not left without a word while something typed is not saved', async () => {
    const isHeld = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    open();
    const taxId = await screen.findByLabelText('Matricule fiscal');
    expect(isHeld()).toBe(false);

    await userEvent.type(taxId, '12');
    expect(isHeld()).toBe(true);

    await save();
    await screen.findByText('Coordonnées enregistrées.');
    expect(isHeld()).toBe(false);
  });

  it('does not show empty fields when it could not be loaded', async () => {
    fakeSchoolApi({ [CONTACT]: () => refuse(503) });
    renderScreen(<SchoolContact />);

    expect(await screen.findByText('Impossible de charger les coordonnées.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Adresse')).toBeNull();
  });
});

readsInArabic('how to reach the school', {
  role: 'SCHOOL_ADMIN',
  page: () => <SchoolContact />,
  routes: { [CONTACT]: () => ({ address: 'صفاقس', phone: '', contactEmail: '', taxId: '' }) },
});
