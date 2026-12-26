/** Every text of a converted screen: the face of its weight, its colour, and the rule for Arabic. */
import { StyleSheet, type TextStyle } from 'react-native';

import { Text, ThemeProvider, buildTheme, semantic, statusColors } from '@klasso/ui-mobile';
import { render, type Screen } from '@/lib/test-utils/render';

const styleOf = (screen: Screen, text: string): TextStyle => {
  const [line] = screen.root.findAll(
    ({ type, children }) => (type as unknown) === 'Text' && children.includes(text),
  );
  return StyleSheet.flatten<TextStyle>(line!.props.style as TextStyle);
};

it.each([
  ['title', 'Fraunces-SemiBold', 28, 34],
  ['section', 'PublicSans-SemiBold', 18, 26],
  ['cardTitle', 'PublicSans-SemiBold', 16, 24],
  ['body', 'PublicSans-Regular', 16, 24],
  ['label', 'PublicSans-Medium', 16, 24],
  ['button', 'PublicSans-SemiBold', 16, 24],
  ['hint', 'PublicSans-Regular', 14, 20],
  ['hintStrong', 'PublicSans-SemiBold', 14, 20],
  ['chip', 'PublicSans-SemiBold', 12, 16],
] as const)('writes a %s in %s at %i / %i', async (variant, fontFamily, fontSize, lineHeight) => {
  const screen = await render(<Text variant={variant}>Cahier</Text>);

  expect(styleOf(screen, 'Cahier')).toMatchObject({ fontFamily, fontSize, lineHeight });
});

it('leaves the weight to the embedded face, which a second weight would thicken', async () => {
  const screen = await render(<Text variant="section">Cahier</Text>);

  expect(styleOf(screen, 'Cahier').fontWeight).toBeUndefined();
});

it('is a body text in ink when nothing is said', async () => {
  const screen = await render(<Text>Cahier</Text>);

  expect(styleOf(screen, 'Cahier')).toMatchObject({ fontSize: 16, color: semantic.text });
});

it('keeps the figures of a column aligned', async () => {
  const screen = await render(<Text>2 498,000 TND</Text>);

  expect(styleOf(screen, '2 498,000 TND').fontVariant).toEqual(['tabular-nums']);
});

it.each([
  ['muted', semantic.textMuted],
  ['positive', statusColors.positive.fg],
  ['caution', statusColors.caution.fg],
  ['negative', statusColors.negative.fg],
  ['info', statusColors.info.fg],
  ['rest', statusColors.rest.fg],
] as const)('says %s by its colour', async (tone, color) => {
  const screen = await render(<Text tone={tone}>Cahier</Text>);

  expect(styleOf(screen, 'Cahier').color).toBe(color);
});

it('is paler when it cannot be used, which a screen reader is told too', async () => {
  const screen = await render(
    <Text tone="disabled" aria-disabled>
      Cahier
    </Text>,
  );

  expect(styleOf(screen, 'Cahier').color).toBe(semantic.textDisabled);
});

it('takes the colour of the school for what acts, and what is written on it', async () => {
  const school = buildTheme('#facc15');
  const screen = await render(
    <ThemeProvider value={school}>
      <Text tone="action">Voir</Text>
      <Text tone="onAction" style={{ backgroundColor: school.primary }}>
        Enregistrer
      </Text>
    </ThemeProvider>,
  );

  expect(styleOf(screen, 'Voir').color).toBe(school.primaryText);
  expect(styleOf(screen, 'Enregistrer').color).toBe(school.onPrimary);
});

describe('a text with Arabic letters', () => {
  it.each(['دفتر المراسلة', 'CP-A الياسمين'])(
    '« %s » is left to the font of the phone',
    async (text) => {
      const screen = await render(<Text variant="title">{text}</Text>);

      const style = styleOf(screen, text);
      expect(style.fontFamily).toBeUndefined();
      expect(style.fontWeight).toBe('600');
    },
  );

  it('has no space between its letters, which are joined', async () => {
    const latin = await render(<Text variant="title">Cahier</Text>);
    const arabic = await render(<Text variant="title">دفتر</Text>);

    expect(styleOf(latin, 'Cahier').letterSpacing).toBeLessThan(0);
    expect(styleOf(arabic, 'دفتر').letterSpacing).toBe(0);
  });

  it('has lines a quarter taller', async () => {
    const screen = await render(<Text>شارك آدم</Text>);

    expect(styleOf(screen, 'شارك آدم').lineHeight).toBe(30);
  });

  it('is found inside another text too', async () => {
    const screen = await render(
      <Text>
        Classe : <Text>الياسمين</Text>
      </Text>,
    );

    expect(styleOf(screen, 'Classe : ').fontFamily).toBeUndefined();
  });
});

it('passes on what a text of the phone takes, and grows with the size the person chose', async () => {
  const screen = await render(
    <Text numberOfLines={2} accessibilityRole="header" style={{ marginTop: 4 }}>
      Cahier
    </Text>,
  );

  const [line] = screen.allByRole('header', 'Cahier');
  expect(line.props).toMatchObject({ numberOfLines: 2 });
  expect(line.props.allowFontScaling).not.toBe(false);
  expect(line.props.maxFontSizeMultiplier).toBeUndefined();
  expect(styleOf(screen, 'Cahier').marginTop).toBe(4);
});

it('can be told not to grow, where a caller asks for it', async () => {
  const screen = await render(<Text allowFontScaling={false}>9+</Text>);

  expect(screen.root.findAll(({ type }) => (type as unknown) === 'Text')[0].props).toMatchObject({
    allowFontScaling: false,
  });
});
