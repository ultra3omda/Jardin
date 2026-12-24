import type { TextsOf } from '@/lib/i18n/texts-of';

/** The first that matches wins: most browsers also claim to be Chrome, and Chrome to be Safari. */
const BROWSERS: [RegExp, string][] = [
  [/Edg(A|iOS)?\//, 'Edge'],
  [/OPR\//, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/(Firefox|FxiOS)\//, 'Firefox'],
  [/(Chrome|CriOS)\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];

/** An iPhone also says « like Mac OS X », and Android says « Linux ». */
const SYSTEMS: [RegExp, string][] = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android|okhttp/, 'Android'],
  [/Windows/, 'Windows'],
  [/Mac OS X/, 'Mac'],
  [/CrOS/, 'Chromebook'],
  [/Linux/, 'Linux'],
];

/** What iOS and Android say on behalf of an app that has no browser. */
const IOS_APP = /CFNetwork\//;
const ANDROID_APP = /okhttp\//;

/** « Chrome sur Windows », from what a browser says of itself. */
export function deviceName(userAgent: string | null, t: TextsOf<'profile'>): string {
  const agent = userAgent ?? '';
  const found = (names: [RegExp, string][]) => names.find(([pattern]) => pattern.test(agent))?.[1];
  const isIosApp = IOS_APP.test(agent);
  const isApp = isIosApp || ANDROID_APP.test(agent);
  const program = found(BROWSERS) ?? (isApp ? t('devices.app') : null);
  const system = isIosApp ? t('devices.iphoneOrIpad') : found(SYSTEMS);
  if (!program) return t('devices.unknown');
  return system ? t('devices.on', { program, system }) : program;
}
