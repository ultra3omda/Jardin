import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import type { ComponentType, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/lib/auth/use-auth-store';
import { latinWords, renderInLocale } from '@/lib/test-utils/render-in-locale';

import { SchoolOfAddressProvider } from '../_components/school-of-address';
import { WelcomePanel } from '../_components/welcome-panel';
import ForgotPasswordPage from '../forgot-password/page';
import LoginPage from '../login/page';
import RegisterPage from '../register/page';
import ResetPasswordPage from '../reset-password/page';
import UnknownSchool from '../t/not-found';
import VerifyEmailPage from '../verify-email/page';

let query = '';
vi.mock('next/navigation', async (original) => ({
  ...(await original<typeof import('next/navigation')>()),
  useSearchParams: () => new URLSearchParams(query),
}));

const TOKEN = 'token=0123456789abcdefghij';
const NAME = 'مدرسة النور';
const INVITED = {
  bound: true,
  organizationName: NAME,
  invitedEmail: 'lina@ecole.example',
  intendedRole: 'SCHOOL_ADMIN',
};
const FREE = { ...INVITED, bound: false, organizationName: null, invitedEmail: null };

const server = vi.fn<typeof fetch>();
const answers = (status: number, body?: unknown) =>
  server.mockResolvedValueOnce(
    new Response(body === undefined ? null : JSON.stringify(body), { status }),
  );

/** Fills the fields in their order on the page, then sends the form. */
function send(...typed: string[]): void {
  const fields = document.querySelectorAll('input:not([type="hidden"]):not([readonly])');
  typed.forEach((value, place) => fireEvent.change(fields[place]!, { target: { value } }));
  fireEvent.submit(document.querySelector('form')!);
}

const refused = async () => void (await screen.findAllByRole('alert'));
const title = async () => void (await screen.findByRole('heading', { level: 1 }));

function InSchool({ children }: { children: ReactNode }) {
  const school = { slug: 'ennour', name: NAME, logoUrl: 'https://klasso.tn/logo.png' };
  return <SchoolOfAddressProvider school={school}>{children}</SchoolOfAddressProvider>;
}
const SchoolLogin = () => (
  <InSchool>
    <LoginPage />
  </InSchool>
);
const Welcome = () => <WelcomePanel />;

interface Reading {
  address?: string;
  /** What the server answers, in the order of the questions. */
  server?: [status: number, body?: unknown][];
  then?: () => Promise<void>;
}

const READINGS: [what: string, Page: ComponentType, reading?: Reading][] = [
  ['the welcome beside the forms', Welcome],
  ['the sign-in', LoginPage],
  ['the sign-in, sent empty', LoginPage, { then: async () => (send(), refused()) }],
  [
    'the sign-in, with a wrong password',
    LoginPage,
    { server: [[401]], then: async () => (send('a@ecole.example', 'x'), refused()) },
  ],
  [
    'the sign-in, for an address to confirm',
    LoginPage,
    {
      server: [[403, { code: 'EMAIL_NOT_VERIFIED' }]],
      then: async () => (send('a@ecole.example', 'x'), refused()),
    },
  ],
  [
    'the sign-in, for an address known to two schools',
    LoginPage,
    {
      server: [
        [
          400,
          {
            code: 'TENANT_SLUG_REQUIRED',
            availableTenants: [
              { slug: 'ennour', name: NAME },
              { slug: 'zitouna', name: 'روضة الزيتونة' },
            ],
          },
        ],
      ],
      then: async () => (send('a@ecole.example', 'x'), refused()),
    },
  ],
  ['the sign-in of a school', SchoolLogin],
  ['a forgotten password', ForgotPasswordPage],
  [
    'a forgotten password, sent empty',
    ForgotPasswordPage,
    { then: async () => (send(), refused()) },
  ],
  [
    'a forgotten password, once the link has left',
    ForgotPasswordPage,
    { server: [[204]], then: async () => (send('a@ecole.example'), title()) },
  ],
  ['a new password, from a link that was cut', ResetPasswordPage],
  ['a new password', ResetPasswordPage, { address: TOKEN }],
  [
    'a new password, typed in two ways',
    ResetPasswordPage,
    { address: TOKEN, then: async () => (send('Un-mot-de-passe-1', 'Un-autre'), refused()) },
  ],
  [
    'a new password, from a link that expired',
    ResetPasswordPage,
    {
      address: TOKEN,
      server: [[400, { code: 'PASSWORD_RESET_TOKEN_EXPIRED' }]],
      then: async () => (send('Un-mot-de-passe-1', 'Un-mot-de-passe-1'), refused()),
    },
  ],
  ['an address confirmed', VerifyEmailPage, { address: TOKEN, server: [[204]], then: title }],
  [
    'an address not confirmed',
    VerifyEmailPage,
    {
      address: TOKEN,
      server: [[400, { code: 'EMAIL_VERIFICATION_TOKEN_EXPIRED' }]],
      then: refused,
    },
  ],
  [
    'an address, without an answer',
    VerifyEmailPage,
    { address: TOKEN, server: [[503]], then: refused },
  ],
  ['a registration without an invitation', RegisterPage],
  [
    'an invitation that opens nothing',
    RegisterPage,
    { address: TOKEN, server: [[404, { code: 'INVITE_NOT_USABLE' }]], then: refused },
  ],
  [
    'an invitation, without an answer',
    RegisterPage,
    { address: TOKEN, server: [[503]], then: refused },
  ],
  [
    'an invitation into a school, sent empty',
    RegisterPage,
    {
      address: TOKEN,
      server: [[200, INVITED]],
      then: async () => (await waitForTheForm(), send(), refused()),
    },
  ],
  [
    'an invitation to create a school, sent empty',
    RegisterPage,
    {
      address: TOKEN,
      server: [[200, FREE]],
      then: async () => (await waitForTheForm(), send(), refused()),
    },
  ],
  ['a school that does not exist', UnknownSchool],
];

const waitForTheForm = () => waitFor(() => expect(document.querySelector('form')).not.toBeNull());

beforeEach(() => {
  server.mockReset();
  // Never answers, unless a test says so: the page stays in its waiting state.
  server.mockReturnValue(new Promise(() => {}));
  vi.stubGlobal('fetch', server);
});

afterEach(() => {
  cleanup();
  useAuthStore.getState().clear();
  vi.unstubAllGlobals();
});

describe('in Arabic', () => {
  it.each(READINGS)('%s', async (_, Page, { address = '', server: said = [], then } = {}) => {
    query = address;
    said.forEach(([status, body]) => answers(status, body));

    renderInLocale(<Page />, 'ar');
    await then?.();

    expect(document.body.textContent).not.toBe('');
    expect(latinWords(document.body).join(' ')).toBe('');
  });

  it.each([
    ['of an address', VerifyEmailPage],
    ['of an invitation', RegisterPage],
  ])('the check %s, while it lasts', (_, Page) => {
    query = TOKEN;
    renderInLocale(<Page />, 'ar');

    expect(document.body.textContent).not.toBe('');
    expect(latinWords(document.body).join(' ')).toBe('');
  });
});
