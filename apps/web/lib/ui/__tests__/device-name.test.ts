import { createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';

import type { Locale } from '@/i18n';
import { MESSAGES } from '@/lib/test-utils/in-locale';

import { deviceName } from '../device-name';

const textsIn = (locale: Locale) =>
  createTranslator({ locale, messages: MESSAGES[locale], namespace: 'profile' });

const WEBKIT = 'AppleWebKit/537.36 (KHTML, like Gecko)';

describe('deviceName', () => {
  it.each([
    [
      `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${WEBKIT} Chrome/140.0.0.0 Safari/537.36`,
      'Chrome sur Windows',
    ],
    [
      `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${WEBKIT} Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0`,
      'Edge sur Windows',
    ],
    [
      `Mozilla/5.0 (Linux; Android 10; K) ${WEBKIT} Chrome/140.0.0.0 Mobile Safari/537.36`,
      'Chrome sur Android',
    ],
    [
      `Mozilla/5.0 (Linux; Android 14; SM-A155F) ${WEBKIT} SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36`,
      'Samsung Internet sur Android',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1',
      'Safari sur iPhone',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0.7339.39 Mobile/15E148 Safari/604.1',
      'Chrome sur iPhone',
    ],
    [
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15',
      'Safari sur Mac',
    ],
    [
      'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:142.0) Gecko/20100101 Firefox/142.0',
      'Firefox sur Linux',
    ],
    ['Klasso/12 CFNetwork/3826.600.41 Darwin/24.6.0', 'Application Klasso sur iPhone ou iPad'],
    ['okhttp/4.12.0', 'Application Klasso sur Android'],
    ['node', 'Appareil inconnu'],
    [null, 'Appareil inconnu'],
  ])('%s → %s', (userAgent, expected) => {
    expect(deviceName(userAgent, textsIn('fr'))).toBe(expected);
  });

  it.each([
    ['en', 'Klasso app on iPhone or iPad', 'Unknown device'],
    ['es', 'Aplicación Klasso en iPhone o iPad', 'Dispositivo desconocido'],
    ['ar', 'تطبيق كلاسو على iPhone أو iPad', 'جهاز غير معروف'],
  ] as const)('is said in the language of the reader (%s)', (locale, app, unknown) => {
    expect(deviceName('Klasso/12 CFNetwork/3826.600.41', textsIn(locale))).toBe(app);
    expect(deviceName('node', textsIn(locale))).toBe(unknown);
  });
});
