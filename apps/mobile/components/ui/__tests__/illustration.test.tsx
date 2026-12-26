/** The pictures of the app: each one of the folder has a name, a size and a reading. */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { I18nManager, Image, StyleSheet, type ImageStyle } from 'react-native';

import { Illustration, ratioOf, type IllustrationName } from '@/components/ui/Illustration';
import { ILLUSTRATION_SOURCES } from '@/components/ui/illustration-sources';
import { render, type Screen } from '@/lib/test-utils/render';

const FOLDER = join(__dirname, '..', '..', '..', 'assets', 'illustrations');
const FILES = readdirSync(FOLDER);
const NAMES = Object.keys(ILLUSTRATION_SOURCES) as IllustrationName[];

const picture = (screen: Screen) => screen.root.findByType(Image).props;
const styleOf = (screen: Screen) =>
  StyleSheet.flatten<ImageStyle>(picture(screen).style as ImageStyle);

describe('the list of the pictures', () => {
  it('names every picture of the folder, and no other (scripts/write-illustration-sources.mjs)', () => {
    const inFolder = FILES.filter((file) => !file.includes('@')).map((file) =>
      file.replace(/\.webp$/, ''),
    );

    expect(NAMES).toEqual(inFolder.sort());
  });

  it.each(NAMES)('%s comes at the three densities of a phone', (name) => {
    expect(FILES).toEqual(
      expect.arrayContaining([`${name}.webp`, `${name}@2x.webp`, `${name}@3x.webp`]),
    );
  });

  it.each(NAMES)('%s has a file of its own', (name) => {
    expect(ILLUSTRATION_SOURCES[name]).toBeTruthy();
    const others = NAMES.filter((other) => other !== name).map(
      (other) => ILLUSTRATION_SOURCES[other],
    );
    expect(others).not.toContainEqual(ILLUSTRATION_SOURCES[name]);
  });
});

describe('its size', () => {
  it('is a square for a small picture', async () => {
    const screen = await render(<Illustration name="aucun-message" size={120} alt="" />);

    expect(styleOf(screen)).toMatchObject({ width: 120, height: 120 });
  });

  it('stands, four by five, for a scene of the first steps', async () => {
    const screen = await render(<Illustration name="accueil-journee" size={240} alt="" />);

    expect(styleOf(screen)).toMatchObject({ width: 240, height: 300 });
  });

  it('lies, sixteen by nine, for a scene of an activity', async () => {
    const screen = await render(<Illustration name="activite-art" size={320} alt="" />);

    expect(styleOf(screen)).toMatchObject({ width: 320, height: 180 });
  });

  it('knows the shape of every picture', () => {
    const shapes = new Set(NAMES.map((name) => ratioOf(name)));

    expect([...shapes].sort()).toEqual([4 / 5, 1, 16 / 9]);
  });

  it('is never cut: the whole picture is shown', async () => {
    const screen = await render(<Illustration name="activite-sport" size={300} alt="" />);

    expect(picture(screen).resizeMode).toBe('contain');
  });
});

describe('to a screen reader', () => {
  it('is skipped when it only decorates', async () => {
    const screen = await render(<Illustration name="tout-est-lu" size={120} alt="" />);

    expect(screen.allByRole('image')).toHaveLength(0);
    expect(picture(screen)).toMatchObject({ accessible: false, 'aria-hidden': true });
  });

  it('is an image with what it shows', async () => {
    const screen = await render(
      <Illustration name="entree-portail" size={160} alt="Le portail de l'école, ouvert" />,
    );

    expect(picture(screen)).toMatchObject({
      accessible: true,
      accessibilityRole: 'image',
      accessibilityLabel: "Le portail de l'école, ouvert",
    });
  });
});

it('is not turned over where the page reads from the right', async () => {
  jest.replaceProperty(I18nManager, 'isRTL', true);
  const screen = await render(<Illustration name="transport-arret" size={120} alt="" />);

  expect(styleOf(screen).transform).toBeUndefined();
  jest.restoreAllMocks();
});
