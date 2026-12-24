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
const counted = (value: string) => <KpiCard label="1" value={value} variant="blue" />;

describe.each([
  ['a title', titled],
  ['a figure', counted],
])('%s', (_name, shown) => {
  it('is set a little tighter in Latin letters', async () => {
    const screen = await render(shown('Accueil'));

    expect(spacing(screen, 'Accueil')).toBeLessThan(0);
  });

  it.each(['الرئيسية', 'CP-A الياسمين'])('leaves the letters of « %s » as they are', async (text) => {
    const screen = await render(shown(text));

    expect(spacing(screen, text)).toBe(0);
  });
});
