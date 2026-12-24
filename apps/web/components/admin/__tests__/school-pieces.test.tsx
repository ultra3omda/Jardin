import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { closeSchool, signIn } from '@/lib/api/__tests__/fake-school-api';
import { renderScreen } from '@/lib/api/__tests__/render-screen';
import { latinWords } from '@/lib/test-utils/in-locale';

import { CopyLink } from '../copy-link';
import { InvitationNews } from '../school-created';
import { SchoolOnly } from '../school-only';

const URL = 'https://klasso.test/register?token=premier';

afterEach(() => {
  vi.restoreAllMocks();
  closeSchool();
});

describe('A link to pass on', () => {
  it('is copied in one press, which is said aloud', async () => {
    const user = userEvent.setup();
    renderScreen(<CopyLink label="Lien d'invitation" url={URL} />);

    await user.click(screen.getByRole('button', { name: "Copier : Lien d'invitation" }));

    expect(await navigator.clipboard.readText()).toBe(URL);
    expect(screen.getByRole('button', { name: "Copié : Lien d'invitation" })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Copié');
  });

  it('is selected, ready to be copied by hand, when the browser refuses', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    renderScreen(<CopyLink label="رابط" url={URL} note="ملاحظة" canOpen />, 'ar');
    const field = screen.getByLabelText<HTMLInputElement>('رابط');

    await user.click(screen.getByRole('button'));

    expect(field.value.slice(field.selectionStart!, field.selectionEnd!)).toBe(URL);
    expect(field).toHaveAccessibleDescription(screen.getByRole('status').textContent!);
    expect(latinWords(document.body)).toEqual([]);
  });

  it('says that opening it leaves the page', () => {
    renderScreen(<CopyLink label="Page de connexion" url={URL} canOpen />);

    expect(
      screen.getByRole('link', { name: 'Ouvrir : Page de connexion (nouvel onglet)' }),
    ).toHaveAttribute('href', URL);
  });
});

it('keeps an address in its own order inside an Arabic sentence', () => {
  renderScreen(<InvitationNews email="lina@ecole.example" emailSent />, 'ar');

  expect(document.body).toHaveTextContent('أُرسلت الدعوة إلى lina@ecole.example.');
  expect(screen.getByText('lina@ecole.example')).toHaveAttribute('dir', 'ltr');
});

it('tells the platform, in its language, that a page belongs to a school', () => {
  signIn('SUPER_ADMIN');
  renderScreen(<SchoolOnly title="الإعدادات">محتوى</SchoolOnly>, 'ar');

  expect(document.body).toHaveTextContent('هذه الصفحة خاصة بمؤسسة');
  expect(document.body).not.toHaveTextContent('محتوى');
  expect(latinWords(document.body)).toEqual([]);
});
