/**
 * Arabic letters are joined: a space taken away or added between them breaks the word.
 */
import { KpiCard, ScreenHeader } from '@klasso/ui-mobile';
import { StyleSheet, type TextStyle } from 'react-native';

import { render, type Screen } from '@/lib/test-utils/render';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

const spacing = (screen: Screen, text: string): number | undefined => {
  const [line] = screen.root.findAll(
    ({ type, children }) => (type as unknown) === 'Text' && children.includes(text),
  );
  return StyleSheet.flatten<TextStyle>(line!.props.style as TextStyle).letterSpacing;
};

const titled = (title: string) => <ScreenHeader title={title} />;
const counted = (value: string) => <KpiCard label="1" value={value} />;

const ARABIC = ['الرئيسية', 'CP-A الياسمين'];

describe('a title', () => {
  it('is set a little tighter in Latin letters', async () => {
    const screen = await render(titled('Accueil'));

    expect(spacing(screen, 'Accueil')).toBeLessThan(0);
  });

  it.each(ARABIC)('leaves the letters of « %s » as they are', async (text) => {
    const screen = await render(titled(text));

    expect(spacing(screen, text)).toBe(0);
  });
});

describe('a figure', () => {
  it('is written in the face of the texts, which nothing tightens', async () => {
    const screen = await render(counted('1 240'));

    expect(spacing(screen, '1 240') ?? 0).toBe(0);
  });

  it.each(ARABIC)('leaves the letters of « %s » as they are', async (text) => {
    const screen = await render(counted(text));

    expect(spacing(screen, text)).toBe(0);
  });
});
