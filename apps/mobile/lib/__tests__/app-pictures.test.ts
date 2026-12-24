/**
 * The pictures of the app: its icon, its launch screen, its notifications, the home screen of a
 * phone. Nothing else looks at them before a build for the stores, which fails late, or is refused.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const APP = join(__dirname, '..', '..');
const { expo } = JSON.parse(readFileSync(join(APP, 'app.json'), 'utf8'));
const PAGE = readFileSync(join(APP, 'public', 'index.html'), 'utf8');

const GREYSCALE_WITH_ALPHA = 4;
const COLOUR = 2;
const COLOUR_WITH_ALPHA = 6;

/** What the first bytes of a PNG file say of it. */
function picture(path: string) {
  const bytes = readFileSync(join(APP, path));
  expect(bytes.subarray(1, 4).toString('latin1')).toBe('PNG');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), kind: bytes[25] };
}

function settingsOf(plugin: string): Record<string, unknown> {
  const entry = expo.plugins.find((one: unknown) => Array.isArray(one) && one[0] === plugin);
  return entry?.[1] ?? {};
}

describe('the pictures that a build for the stores asks for', () => {
  it('has an icon without transparency, which the App Store refuses', () => {
    expect(picture(expo.icon)).toEqual({ width: 1024, height: 1024, kind: COLOUR });
  });

  it('has the icon that Android cuts and colours by itself', () => {
    const { foregroundImage, monochromeImage, backgroundColor } = expo.android.adaptiveIcon;
    for (const path of [foregroundImage, monochromeImage]) {
      expect(picture(path)).toEqual({ width: 1024, height: 1024, kind: COLOUR_WITH_ALPHA });
    }
    expect(backgroundColor).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('gives the launch screen its picture, without which Android does not compile', () => {
    const { image, imageWidth, backgroundColor } = settingsOf('expo-splash-screen');
    expect(picture(image as string)).toEqual({ width: 512, height: 512, kind: COLOUR_WITH_ALPHA });
    expect(imageWidth).toEqual(expect.any(Number));
    expect(PAGE).toContain(`background: ${String(backgroundColor)}`);
  });

  it('gives the notifications of Android a shape instead of a white square', () => {
    const { icon, color } = settingsOf('expo-notifications');
    const { width, height, kind } = picture(icon as string);
    expect({ width, height }).toEqual({ width: 96, height: 96 });
    expect([COLOUR_WITH_ALPHA, GREYSCALE_WITH_ALPHA]).toContain(kind);
    expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('asks for no permission that the app does not use', () => {
    expect(expo.android.blockedPermissions).toEqual(
      expect.arrayContaining([
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.SYSTEM_ALERT_WINDOW',
      ]),
    );
  });
});

describe('the app put on the home screen from its web version', () => {
  const linked = (rel: string) =>
    PAGE.match(new RegExp(`<link rel="${rel}" href="/([^"]+)"`))?.[1] ?? '';
  const manifest = JSON.parse(readFileSync(join(APP, 'public', linked('manifest')), 'utf8'));

  it('opens in its own window, on its first page', () => {
    expect(manifest).toMatchObject({ name: 'Klasso', display: 'standalone', start_url: '/' });
  });

  it('has each icon at the size it is announced', () => {
    for (const { src, sizes } of manifest.icons) {
      const { width, height } = picture(join('public', src));
      expect(`${width}x${height}`).toBe(sizes);
    }
    const sizes = manifest.icons.map((icon: { sizes: string }) => icon.sizes);
    expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']));
  });

  it('has an icon that a round frame does not cut', () => {
    const purposes = manifest.icons.map((icon: { purpose?: string }) => icon.purpose);
    expect(purposes).toContain('maskable');
  });

  it('has the icon of an iPhone', () => {
    const path = join('public', linked('apple-touch-icon'));
    expect(existsSync(join(APP, path))).toBe(true);
    expect(picture(path)).toEqual({ width: 180, height: 180, kind: COLOUR });
  });
});

describe('the page that holds the web version', () => {
  it('leaves Expo its blanks and its root', () => {
    for (const blank of ['%LANG_ISO_CODE%', '%WEB_TITLE%', '<div id="root"></div>', '</head>']) {
      expect(PAGE).toContain(blank);
    }
  });

  it('gets shorter when a keyboard opens, so that what is typed stays in sight', () => {
    expect(PAGE).toMatch(/<meta\s+name="viewport"[^>]*interactive-widget=resizes-content/);
  });

  it('runs no script of its own, which the server forbids', () => {
    expect(PAGE).not.toMatch(/<script|\son[a-z]+=/);
  });
});
