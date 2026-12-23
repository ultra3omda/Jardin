/**
 * Direction of the layout over several launches. As on a phone, the direction
 * that the app asks for is kept by the system for the next launch, while
 * `isRTL` tells the one of the current launch and never changes.
 */
type I18n = typeof import('@/lib/i18n');

interface Device {
  language: string;
  chosen: string | null;
  /** What the system will use at the next launch. */
  isRtl: boolean;
}

function launch(device: Device, os: 'android' | 'web' = 'android'): I18n {
  jest.resetModules();
  const isRTL = device.isRtl;
  let isRtlAllowed = true;
  jest.doMock('react-native', () => ({
    Platform: { OS: os },
    I18nManager:
      os === 'web'
        ? { allowRTL: () => undefined, forceRTL: () => undefined }
        : {
            isRTL,
            allowRTL: (isAllowed: boolean) => {
              isRtlAllowed = isAllowed;
              if (!isAllowed) device.isRtl = false;
            },
            forceRTL: (isForced: boolean) => {
              device.isRtl = isForced && isRtlAllowed;
            },
          },
  }));
  jest.doMock('expo-localization', () => ({
    getLocales: () => [{ languageCode: device.language }],
  }));
  jest.doMock('expo-secure-store', () => ({
    getItem: () => device.chosen,
    getItemAsync: async () => device.chosen,
    setItemAsync: async (_key: string, value: string) => {
      device.chosen = value;
    },
  }));
  return jest.requireActual<I18n>('@/lib/i18n');
}

/** Everything that the app does by itself while it starts. */
const started = () => new Promise((resolve) => setTimeout(resolve, 0));

async function directionsOver(launches: number, device: Device): Promise<boolean[]> {
  const directions: boolean[] = [];
  for (let n = 0; n < launches; n += 1) {
    directions.push(device.isRtl);
    launch(device);
    await started();
  }
  return directions;
}

afterEach(() => jest.restoreAllMocks());

describe('on a phone', () => {
  it('stays right-to-left once Arabic is chosen on a phone in French', async () => {
    const device: Device = { language: 'fr', chosen: 'ar', isRtl: true };

    expect(await directionsOver(4, device)).toEqual([true, true, true, true]);
  });

  it('stays left-to-right once French is chosen on a phone in Arabic', async () => {
    const device: Device = { language: 'ar', chosen: 'fr', isRtl: false };

    expect(await directionsOver(4, device)).toEqual([false, false, false, false]);
  });

  it('follows the language of the phone until one is chosen', async () => {
    const device: Device = { language: 'ar', chosen: null, isRtl: false };
    const { default: i18n } = launch(device);
    await started();

    expect(i18n.language).toBe('ar');
    expect(device.isRtl).toBe(true);
  });

  it('starts in the chosen language, whatever the language of the phone', () => {
    const { default: i18n } = launch({ language: 'fr', chosen: 'ar', isRtl: true });

    expect(i18n.language).toBe('ar');
  });

  it('asks for a restart when the direction changes, and only then', async () => {
    const device: Device = { language: 'fr', chosen: null, isRtl: false };
    const { setAppLanguage } = launch(device);

    expect(await setAppLanguage('en')).toEqual({ rtlChanged: false });
    expect(await setAppLanguage('ar')).toEqual({ rtlChanged: true });
    expect(device.isRtl).toBe(true);
  });

  it('forgets Arabic when the person changes their mind before restarting', async () => {
    const device: Device = { language: 'fr', chosen: null, isRtl: false };
    const { setAppLanguage } = launch(device);

    await setAppLanguage('ar');
    await setAppLanguage('fr');

    expect(device.isRtl).toBe(false);
  });

  it('starts in the language of the phone when the choice cannot be read', () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const device: Device = { language: 'fr', chosen: null, isRtl: false };
    Object.defineProperty(device, 'chosen', {
      get: () => {
        throw new Error('The keychain is locked');
      },
    });

    expect(launch(device).default.language).toBe('fr');
  });
});

describe('in a browser', () => {
  const page = { documentElement: { dir: '' } };

  beforeEach(() => {
    page.documentElement.dir = '';
    Object.assign(globalThis, { document: page });
  });

  afterEach(() => {
    Reflect.deleteProperty(globalThis, 'document');
    Reflect.deleteProperty(globalThis, 'localStorage');
  });

  it('displays the page in the direction of the chosen language', () => {
    Object.assign(globalThis, { localStorage: { getItem: () => 'ar' } });

    launch({ language: 'fr', chosen: null, isRtl: false }, 'web');

    expect(page.documentElement.dir).toBe('rtl');
  });

  it('changes the direction at once, without asking for a restart', async () => {
    Object.assign(globalThis, { localStorage: { getItem: () => null, setItem: () => undefined } });
    const { setAppLanguage } = launch({ language: 'fr', chosen: null, isRtl: false }, 'web');
    expect(page.documentElement.dir).toBe('ltr');

    expect(await setAppLanguage('ar')).toEqual({ rtlChanged: false });

    expect(page.documentElement.dir).toBe('rtl');
  });
});
