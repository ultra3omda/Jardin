import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { TurnstileProps } from '@marsidev/react-turnstile';
import { forwardRef, useImperativeHandle, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Locale } from '@/i18n';
import { receive } from '@/lib/test-utils/from-server';
import {
  LOCALES,
  MESSAGES,
  inLocale,
  latinWords,
  renderInLocale,
} from '@/lib/test-utils/render-in-locale';

const widget = vi.hoisted(() => ({
  props: null as TurnstileProps | null,
  reset: vi.fn(),
}));

vi.mock('@marsidev/react-turnstile', () => ({
  Turnstile: forwardRef(function FakeTurnstile(props: TurnstileProps, ref) {
    widget.props = props;
    useImperativeHandle(ref, () => ({ reset: widget.reset }));
    return <div data-testid="turnstile" />;
  }),
}));

vi.mock('@/i18n/routing', () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

const TYPED = {
  firstName: 'Karim',
  lastName: 'Ben Salem',
  email: 'direction@ecole-exemple.tn',
  schoolName: 'École Exemple',
};

const answer = vi.fn<typeof fetch>();

/** The site key is read when the module loads, as in the browser. */
async function openForm(locale: Locale, siteKey = ''): Promise<HTMLElement> {
  vi.stubEnv('NEXT_PUBLIC_TURNSTILE_SITE_KEY', siteKey);
  vi.resetModules();
  const { DemoForm } = await import('../demo-form');
  return renderInLocale(<DemoForm />, locale).container;
}

function text(locale: Locale) {
  return MESSAGES[locale].landing.demoForm;
}

function field(locale: Locale, name: 'phone' | 'message' | keyof typeof TYPED): HTMLElement {
  return screen.getByRole('textbox', { name: text(locale).fields[name] });
}

async function fillIn(locale: Locale, values: Partial<typeof TYPED> = TYPED): Promise<void> {
  const user = userEvent.setup();
  for (const [name, value] of Object.entries(values)) {
    await user.click(field(locale, name as keyof typeof TYPED));
    await user.paste(value);
  }
}

async function send(locale: Locale): Promise<void> {
  await userEvent.setup().click(screen.getByRole('button', { name: text(locale).submit }));
}

function sentBody(): Record<string, unknown> {
  const [url, init] = answer.mock.calls[0] ?? [];
  expect(url).toBe('/api/public/demo-request');
  return JSON.parse(String(init?.body)) as Record<string, unknown>;
}

beforeEach(() => {
  answer.mockReset();
  answer.mockResolvedValue(
    Response.json({ success: true, requestId: 'dr_1', confirmationSent: true }),
  );
  widget.reset.mockReset();
  vi.stubGlobal('fetch', answer);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe.each(LOCALES)('DemoForm in %s, without an anti-spam key', (locale) => {
  it('sends the request with the optional fields left empty and says what happens next', async () => {
    await openForm(locale);
    await fillIn(locale);

    await send(locale);

    const next = await screen.findByRole('status');
    expect(next).toHaveTextContent(text(locale).success.description);
    expect(next).toHaveTextContent(text(locale).success.confirmation);
    expect(next).toHaveTextContent('dr_1');
    expect(sentBody()).toEqual({
      ...TYPED,
      studentsCount: '50-200',
      locale,
      elapsedMs: expect.any(Number) as number,
    });
  });

  it('offers the sizes of a school in words', async () => {
    await openForm(locale);

    const sizes = within(screen.getByRole('combobox')).getAllByRole('option');
    const words = text(locale).studentsCountOptions;
    expect(sizes.map((size) => [size.getAttribute('value'), size.textContent])).toEqual([
      ['<50', words.lt50],
      ['50-200', words['50to200']],
      ['200-500', words['200to500']],
      ['500+', words.gt500],
    ]);
  });

  it('explains each missing field next to it, and sends nothing', async () => {
    await openForm(locale);

    await send(locale);

    const firstName = field(locale, 'firstName');
    await waitFor(() =>
      expect(firstName).toHaveAccessibleDescription(text(locale).fieldErrors.required),
    );
    expect(firstName).toBeInvalid();
    expect(firstName).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveTextContent(text(locale).errors.validation);
    expect(answer).not.toHaveBeenCalled();
  });
});

describe('DemoForm', () => {
  it('is entirely in Arabic on the Arabic page, down to its error messages', async () => {
    const page = await openForm('ar');
    await fillIn('ar', { email: 'pas-une-adresse' });

    await send('ar');

    await screen.findByRole('alert');
    expect(field('ar', 'email')).toHaveAccessibleDescription(text('ar').fieldErrors.email);
    expect(latinWords(page)).toEqual([]);
  });

  it('does not promise a confirmation e-mail that did not leave', async () => {
    answer.mockResolvedValue(
      Response.json({ success: true, requestId: 'dr_1', confirmationSent: false }),
    );
    await openForm('fr');
    await fillIn('fr');

    await send('fr');

    const next = await screen.findByRole('status');
    expect(next).toHaveTextContent(text('fr').success.description);
    expect(next).not.toHaveTextContent(text('fr').success.confirmation);
  });

  it.each([
    ['the rate limit', 429, {}, 'rateLimit'],
    ['a refused field', 400, { message: ['phone is wrong'] }, 'validation'],
    ['the robot traps', 400, { code: 'SPAM_SUSPECTED' }, 'spam'],
    ['the anti-spam check', 400, { code: 'TURNSTILE_FAILED' }, 'turnstile'],
    ['a request that could not be saved', 503, {}, 'unavailable'],
    ['an API that is down', 502, { code: 'UPSTREAM_UNAVAILABLE' }, 'unavailable'],
  ] as const)(
    'shows a message for %s and keeps what was typed',
    async (_case, status, body, key) => {
      answer.mockResolvedValue(Response.json(body, { status }));
      await openForm('en');
      await fillIn('en');

      await send('en');

      expect(await screen.findByRole('alert')).toHaveTextContent(text('en').errors[key]);
      expect(field('en', 'firstName')).toHaveValue(TYPED.firstName);
      expect(field('en', 'email')).toHaveValue(TYPED.email);
      expect(screen.getByRole('button', { name: text('en').submit })).toBeEnabled();
      expect(screen.getByRole('link', { name: 'support@klasso.tn' })).toBeVisible();
    },
  );

  it('shows a message when the network is down', async () => {
    answer.mockRejectedValue(new TypeError('Failed to fetch'));
    await openForm('fr');
    await fillIn('fr');

    await send('fr');

    expect(await screen.findByRole('alert')).toHaveTextContent(text('fr').errors.network);
    expect(field('fr', 'schoolName')).toHaveValue(TYPED.schoolName);
  });

  it('sends the phone and the message when they are filled in', async () => {
    await openForm('fr');
    await fillIn('fr');
    await userEvent.type(field('fr', 'phone'), '+216 71 123 456');
    await userEvent.type(field('fr', 'message'), 'Appelez-moi après 16 h');

    await send('fr');

    await screen.findByRole('status');
    expect(sentBody()).toMatchObject({
      phone: '+216 71 123 456',
      message: 'Appelez-moi après 16 h',
    });
  });

  it('keeps the name of its button while the request is on its way, and sends it once', async () => {
    let arrive: (response: Response) => void = () => undefined;
    answer.mockReturnValue(new Promise<Response>((resolve) => (arrive = resolve)));
    await openForm('fr');
    await fillIn('fr');

    await send('fr');
    const button = await screen.findByRole('button', { name: text('fr').submit, busy: true });
    await userEvent.setup().click(button);

    expect(answer).toHaveBeenCalledTimes(1);
    arrive(Response.json({ success: true, requestId: 'dr_1', confirmationSent: true }));
    await screen.findByRole('status');
  });

  it('shows a refusal in the colour and with the shape of what needs an action', async () => {
    await openForm('fr');

    await send('fr');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(text('fr').errors.validation);
    expect(alert.className).toContain('text-negative');
    expect(alert.querySelector('svg')).not.toBeNull();
  });

  it('cannot be sent before React takes over, and keeps what was typed until then', async () => {
    const { DemoForm } = await import('../demo-form');
    const { takeOver } = receive(inLocale(<DemoForm />, 'fr'));
    const button = screen.getByRole('button', { name: text('fr').submit });
    expect(button).toBeDisabled();
    (field('fr', 'firstName') as HTMLInputElement).value = 'Karim';

    takeOver();

    expect(button).toBeEnabled();
    expect(field('fr', 'firstName')).toHaveValue('Karim');
  });

  it('hides the robot trap from people and assistive technology', async () => {
    const page = await openForm('fr');

    const trap = page.querySelector('input[name="website"]');
    expect(trap).toHaveAttribute('tabindex', '-1');
    expect(trap?.closest('[aria-hidden="true"]')).not.toBeNull();
  });
});

describe('DemoForm with an anti-spam key', () => {
  it('asks to wait, and sends nothing, while the check has not answered', async () => {
    await openForm('fr', 'site-key');
    await fillIn('fr');

    await send('fr');

    expect(await screen.findByRole('alert')).toHaveTextContent(text('fr').errors.turnstile);
    expect(answer).not.toHaveBeenCalled();
  });

  it('sends the token, and asks for a new one after a failure since it works only once', async () => {
    answer.mockResolvedValue(Response.json({}, { status: 429 }));
    await openForm('fr', 'site-key');
    await fillIn('fr');
    widget.props?.onSuccess?.('token-from-cloudflare');

    await send('fr');

    await screen.findByRole('alert');
    expect(sentBody()).toMatchObject({ turnstileToken: 'token-from-cloudflare' });
    expect(widget.reset).toHaveBeenCalledOnce();

    await send('fr');
    expect(answer).toHaveBeenCalledOnce();
    expect(screen.getByRole('alert')).toHaveTextContent(text('fr').errors.turnstile);
  });
});
