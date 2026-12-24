import { act, cleanup, renderHook } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import type { Locale } from '@/i18n';
import ar from '@/messages/ar/index';
import en from '@/messages/en/index';
import es from '@/messages/es/index';
import fr from '@/messages/fr/index';

import { say } from '../say';
import { useSchemaResolver } from '../use-schema-resolver';

const MESSAGES = { fr, en, es, ar };

/** What a form says of its only field when it is sent with this value. */
async function refusalOf(field: z.ZodTypeAny, value: unknown, locale: Locale = 'fr') {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]}>
      {children}
    </NextIntlClientProvider>
  );
  const { result } = renderHook(
    () => {
      const form = useForm<{ field: unknown }>({
        resolver: useSchemaResolver(z.object({ field })),
        defaultValues: { field: value },
      });
      // Read while rendering: the form only follows what is looked at.
      return { form, message: form.formState.errors.field?.message };
    },
    { wrapper },
  );
  await act(async () => result.current.form.handleSubmit(() => undefined)());
  return result.current.message;
}

afterEach(cleanup);

describe('what a form says of a field it refuses', () => {
  it.each<[what: string, field: z.ZodTypeAny, value: unknown, sentence: string]>([
    ['left empty', z.string().min(1), '', 'Ce champ est obligatoire.'],
    ['never touched', z.string(), undefined, 'Ce champ est obligatoire.'],
    ['too short', z.string().min(2), 'A', 'Écrivez au moins 2 caractères.'],
    ['too long', z.string().max(3), 'ABCD', 'Écrivez 3 caractères au plus.'],
    [
      'not an address',
      z.string().email(),
      'karim@',
      'Cette adresse e-mail semble incomplète. Vérifiez-la.',
    ],
    [
      'not a web address',
      z.string().url(),
      'klasso',
      'Cette adresse web semble incomplète. Vérifiez-la.',
    ],
    ['not in the list', z.enum(['A', 'B']), '', 'Faites un choix dans la liste.'],
    ['without any choice', z.array(z.string()).min(1), [], 'Choisissez au moins un élément.'],
    ['with too many choices', z.array(z.string()).max(1), ['A', 'B'], 'Choisissez-en 1 au plus.'],
    ['an amount left empty', z.number(), null, 'Ce champ est obligatoire.'],
    ['an amount that is not one', z.number(), Number.NaN, 'Écrivez un nombre.'],
    ['a number that is text', z.coerce.number(), 'douze', 'Écrivez un nombre.'],
    ['a part of a minute', z.number().int(), 1.5, 'Écrivez un nombre entier.'],
    ['too small', z.number().min(1), 0, 'Écrivez 1 ou plus.'],
    [
      'zero where there must be something',
      z.number().gt(0),
      0,
      'Écrivez un nombre plus grand que 0.',
    ],
    ['too great', z.number().max(1440), 2000, 'Écrivez 1440 ou moins.'],
    ['as great as the limit', z.number().lt(10), 10, 'Écrivez un nombre plus petit que 10.'],
    ['of another form', z.string().regex(/^x$/), 'y', 'Vérifiez ce champ.'],
  ])('%s', async (_, field, value, sentence) => {
    expect(await refusalOf(field, value)).toBe(sentence);
  });

  it('is in the language of the page', async () => {
    const title = z.string().max(3);
    expect(await refusalOf(title, 'ABCD', 'en')).toBe('Write no more than 3 characters.');
    cleanup();
    expect(await refusalOf(title, 'ABCD', 'ar')).toBe('اكتب 3 أحرف على الأكثر.');
  });

  it('is the sentence of a rule of its own, when it has one', async () => {
    const start = z.string().refine((time) => /^\d\d:\d\d$/.test(time), say('time'));
    expect(await refusalOf(start, '7 h 30', 'es')).toBe('Escribe la hora así: 14:30');
  });
});
