const KLASSO_APP = 'Application Klasso';

/** The first that matches wins: most browsers also claim to be Chrome, and Chrome to be Safari. */
const PROGRAMS: [RegExp, string][] = [
  [/Edg(A|iOS)?\//, 'Edge'],
  [/OPR\//, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/(Firefox|FxiOS)\//, 'Firefox'],
  [/(Chrome|CriOS)\//, 'Chrome'],
  [/Safari\//, 'Safari'],
  // What iOS and Android say on behalf of an app that has no browser.
  [/(CFNetwork|okhttp)\//, KLASSO_APP],
];

/** An iPhone also says « like Mac OS X », and Android says « Linux ». */
const SYSTEMS: [RegExp, string][] = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/CFNetwork/, 'iPhone ou iPad'],
  [/Android|okhttp/, 'Android'],
  [/Windows/, 'Windows'],
  [/Mac OS X/, 'Mac'],
  [/CrOS/, 'Chromebook'],
  [/Linux/, 'Linux'],
];

/** « Chrome sur Windows », from what a browser says of itself. */
export function deviceName(userAgent: string | null): string {
  const found = (names: [RegExp, string][]) =>
    names.find(([pattern]) => pattern.test(userAgent ?? ''))?.[1];
  const program = found(PROGRAMS);
  const system = found(SYSTEMS);
  if (!program) return 'Appareil inconnu';
  return system ? `${program} sur ${system}` : program;
}
