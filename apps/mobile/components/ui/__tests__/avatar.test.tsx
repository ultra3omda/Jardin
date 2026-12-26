/**
 * The initials of a person in their circle. A phone cuts what goes over a line: Arabic letters,
 * which go further above and below it, take the line of their face; Latin ones keep theirs.
 */
import type { ReactElement } from 'react';
import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';

import { ArabicFacesProvider, Avatar } from '@klasso/ui-mobile';
import { render, type Screen } from '@/lib/test-utils/render';

const withArabicFaces = (page: ReactElement) => (
  <ArabicFacesProvider value>{page}</ArabicFacesProvider>
);

/** From the top of the tallest letter of IBM Plex Sans Arabic to the foot of the lowest, in em. */
const TALLEST_LETTERS = 1.075 + 0.568;
/** The circles of the app: the choice of a child, the top of a home page. */
const SIZES = [32, 44];

const host = (screen: Screen, type: string) =>
  screen.root.findAll((node) => (node.type as unknown) === type)[0]!;
const lettersOf = (screen: Screen) =>
  StyleSheet.flatten<TextStyle>(host(screen, 'Text').props.style as TextStyle);
const circleOf = (screen: Screen) =>
  StyleSheet.flatten<ViewStyle>(host(screen, 'View').props.style as ViewStyle);

describe.each(SIZES)('a circle of %d', (size) => {
  const latin = <Avatar initials="lt" size={size} />;
  const arabic = <Avatar initials="لت" size={size} />;

  it.each([
    ['in every language', latin],
    ['in an app in Arabic', withArabicFaces(latin)],
  ])('keeps the look of Latin initials (%s)', async (_where, page) => {
    const letter = Math.round(size * 0.4);

    const screen = await render(page);

    expect(screen.shows('LT')).toBe(true);
    expect(lettersOf(screen)).toMatchObject({
      fontFamily: 'PublicSans-SemiBold',
      fontSize: letter,
      lineHeight: Math.round(letter * 1.25),
    });
  });

  it('writes Arabic initials in their face, on a line that holds the tallest letters', async () => {
    const screen = await render(withArabicFaces(arabic));

    const { fontFamily, fontSize, lineHeight } = lettersOf(screen);
    expect(fontFamily).toBe('IBMPlexSansArabic-SemiBold');
    expect(fontSize).toBe(Math.round(size * 0.4));
    expect(lineHeight).toBeGreaterThanOrEqual(Math.ceil(fontSize! * TALLEST_LETTERS));
    expect(lineHeight).toBeLessThan(size);
  });

  it('gives them the same line while the font of the phone writes them', async () => {
    const before = lettersOf(await render(arabic));
    const after = lettersOf(await render(withArabicFaces(arabic)));

    expect(before.fontFamily).toBeUndefined();
    expect(before.lineHeight).toBe(after.lineHeight);
  });

  it('has the same circle whatever the letters', async () => {
    const circle = circleOf(await render(latin));

    expect(circle).toMatchObject({ width: size, height: size });
    expect(circleOf(await render(withArabicFaces(arabic)))).toEqual(circle);
  });
});
