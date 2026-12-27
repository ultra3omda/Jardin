import { cleanup, renderHook } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { useAuthStore } from '@/lib/auth/use-auth-store';

import { formatsOf, useFormats } from '../use-formats';

/** Half past midnight on the 16th in Tunis, still the 15th in London and in the files. */
const AT = '2026-10-15T23:30:00.000Z';
const NOW = Date.parse('2026-12-23T12:00:00.000Z');

/** Spaces that never break and marks of direction look the same as the plain text. */
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ').replace(/[\u200e\u200f]/g, '');

afterEach(() => {
  cleanup();
  useAuthStore.getState().clear();
});

describe.each([
  {
    locale: 'fr' as const,
    day: '15/10/2026',
    longDay: 'jeudi 15 octobre 2026',
    moment: '16 oct. 2026, 00:30',
    money: '1 450,500 TND',
    number: '1 234,5',
    marks: ['12,5', '8', '12,50'],
    list: 'gluten, lait',
    ago: ['maintenant', 'il y a 5 min', 'il y a 2 h', 'il y a 1 j', 'il y a 3 j'],
  },
  {
    locale: 'en' as const,
    day: '15/10/2026',
    longDay: 'Thursday, 15 October 2026',
    moment: '16 Oct 2026, 00:30',
    money: 'TND 1,450.500',
    number: '1,234.5',
    marks: ['12.5', '8', '12.50'],
    list: 'gluten, lait',
    ago: ['now', '5 min ago', '2 hr ago', '1 day ago', '3 days ago'],
  },
  {
    locale: 'es' as const,
    day: '15/10/2026',
    longDay: 'jueves, 15 de octubre de 2026',
    moment: '16 oct 2026, 00:30',
    money: '1450,500 TND',
    number: '1234,5',
    marks: ['12,5', '8', '12,50'],
    list: 'gluten, lait',
    ago: ['ahora', 'hace 5 min', 'hace 2 h', 'hace 1 d', 'hace 3 d'],
  },
  {
    locale: 'ar' as const,
    day: '15/10/2026',
    longDay: 'الخميس، 15 أكتوبر 2026',
    moment: '16 أكتوبر 2026، 00:30',
    money: '1.450,500 د.ت',
    number: '1.234,5',
    marks: ['12,5', '8', '12,50'],
    // Each word is set apart, so that a date never mixes with the number before it.
    list: '\u2068gluten\u2069، \u2068lait\u2069',
    ago: ['الآن', 'قبل 5 دقائق', 'قبل ساعتين', 'قبل يوم واحد', 'قبل 3 أيام'],
  },
])('what is written for a reader of $locale', ({ locale, ...expected }) => {
  const formats = formatsOf(locale, 'Africa/Tunis');

  it('has marks as they were given, and averages as on the report card', () => {
    const { mark, average } = formats;
    expect([mark(12.5), mark(8), average(12.5)]).toEqual(expected.marks);
    expect(average(null)).toBe('—');
  });

  it('has the days of the calendar, which have no hour', () => {
    expect(plain(formats.day('2026-10-15'))).toBe(expected.day);
    expect(plain(formats.day('2026-10-15T00:00:00.000Z'))).toBe(expected.day);
    expect(plain(formats.longDay('2026-10-15'))).toBe(expected.longDay);
  });

  it('has the moments by the clock of the school', () => {
    expect(plain(formats.moment(AT))).toBe(expected.moment);
    expect(plain(formats.dayOf(AT))).toBe(expected.day.replace('15/', '16/'));
    expect(formats.time(AT)).toBe('00:30');
  });

  it('has amounts, numbers and lists', () => {
    expect(plain(formats.money(1450.5))).toBe(expected.money);
    expect(plain(formats.money('1450.500'))).toBe(expected.money);
    expect(plain(formats.number(1234.5))).toBe(expected.number);
    expect(formats.list(['gluten', 'lait'])).toBe(expected.list);
    // What is not known leaves no comma behind.
    expect(formats.list(['gluten', null, 'lait', undefined])).toBe(expected.list);
    // What is already set apart is not twice.
    expect(formats.list([formats.list(['gluten'])])).toBe(formats.list(['gluten']));
  });

  it('says how long ago something happened', () => {
    const ago = ['23T11:59:15', '23T11:55:00', '23T09:10:00', '22T06:00:00', '20T12:00:00'].map(
      (at) => plain(formats.ago(`2026-12-${at}.000Z`, NOW)),
    );
    expect(ago).toEqual(expected.ago);
  });
});

describe('the formats of a page', () => {
  it('follow its language and the clock of the school of the person', () => {
    useAuthStore.setState({ tenant: { timezone: 'Asia/Dubai' } as never });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <NextIntlClientProvider locale="es" messages={{}}>
        {children}
      </NextIntlClientProvider>
    );

    const { result, rerender } = renderHook(useFormats, { wrapper });
    const first = result.current;
    rerender();

    expect(first.moment(AT)).toBe('16 oct 2026, 03:30');
    // The same object: an effect that uses it does not start again at each display.
    expect(result.current).toBe(first);
  });

  it('say "now" of an instant that a slow clock puts in the future', () => {
    expect(formatsOf('fr', 'Africa/Tunis').ago('2026-12-23T12:00:30.000Z', NOW)).toBe('maintenant');
  });
});

describe('the days of a week', () => {
  it.each([
    ['fr', 'lundi', 'Dimanche'],
    ['en', 'Monday', 'Sunday'],
    ['es', 'lunes', 'Domingo'],
    ['ar', 'الاثنين', 'الأحد'],
  ] as const)('go from Monday to Sunday in %s', (locale, first, last) => {
    const { weekday, weekdayTitle } = formatsOf(locale, 'Africa/Tunis');

    expect([weekday(1), weekdayTitle(7)]).toEqual([first, last]);
  });
});
