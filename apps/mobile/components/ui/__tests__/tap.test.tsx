/** The one thing that is pressed: it answers under the finger, on an iPhone as on Android. */
import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  Text,
  Vibration,
  type ViewStyle,
} from 'react-native';

import { Card, Tap, ThemeProvider, buildTheme, haptic, semantic } from '@klasso/ui-mobile';
import { render, type Screen } from '@/lib/test-utils/render';

const onPress = jest.fn();
const open = <Text>Ouvrir</Text>;

/** The element that is pressed, before the phone draws it: its style still waits for a finger. */
const pressable = (screen: Screen) =>
  screen.root.findAll((node) => typeof node.props.style === 'function').slice(-1)[0];

/** The motor of the phone, which has not run yet. */
function vibrating() {
  const vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
  vibrate.mockClear();
  return vibrate;
}

/** What the element looks like at rest, then with a finger on it. */
function looks(screen: Screen): Record<'atRest' | 'pressed', ViewStyle> {
  const { style } = pressable(screen).props as {
    style: (state: { pressed: boolean }) => ViewStyle;
  };
  return {
    atRest: StyleSheet.flatten(style({ pressed: false })),
    pressed: StyleSheet.flatten(style({ pressed: true })),
  };
}

const reducingAnimations = (isReduced: boolean) =>
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(isReduced);

afterEach(async () => {
  jest.restoreAllMocks();
  onPress.mockReset();
  // The next test starts from a phone that moves as usual.
  reducingAnimations(false);
  await render(<Tap>{open}</Tap>);
  jest.restoreAllMocks();
});

it('is a button to a screen reader, and can be pressed', async () => {
  const screen = await render(<Tap onPress={onPress}>{open}</Tap>);

  await screen.press('Ouvrir');

  expect(onPress).toHaveBeenCalledTimes(1);
  expect(screen.byRole('button', 'Ouvrir').props.accessibilityState).toMatchObject({
    disabled: false,
  });
});

it('takes another role and a name', async () => {
  const screen = await render(
    <Tap accessibilityRole="link" accessibilityLabel="Ouvrir la facture 12" onPress={onPress}>
      {open}
    </Tap>,
  );

  expect(screen.allByRole('link', 'Ouvrir la facture 12')).toHaveLength(1);
});

it('leaves room for a finger, whatever is drawn in it', async () => {
  const screen = await render(<Tap>{open}</Tap>);

  expect(looks(screen).atRest).toMatchObject({ minWidth: 48, minHeight: 48 });
});

describe('with a finger on it', () => {
  it('takes the soft colour of the school and shrinks a little', async () => {
    const school = buildTheme('#6d3fc4');
    const screen = await render(
      <ThemeProvider value={school}>
        <Tap style={{ backgroundColor: semantic.card, padding: 8 }}>{open}</Tap>
      </ThemeProvider>,
    );

    const { atRest, pressed } = looks(screen);
    expect(atRest).toMatchObject({ backgroundColor: semantic.card, padding: 8 });
    expect(atRest.transform).toBeUndefined();
    expect(pressed).toMatchObject({
      backgroundColor: school.primaryTint,
      padding: 8,
      transform: [{ scale: 0.98 }],
    });
  });

  it('takes the sunken paper where it is asked', async () => {
    const screen = await render(<Tap tint="sunken">{open}</Tap>);

    expect(looks(screen).pressed.backgroundColor).toBe(semantic.sunken);
  });

  it('leaves the colour to a style that sees to it itself', async () => {
    const screen = await render(
      <Tap tint="none" style={({ pressed }) => ({ borderWidth: pressed ? 2 : 1 })}>
        {open}
      </Tap>,
    );

    const { atRest, pressed } = looks(screen);
    expect(atRest.borderWidth).toBe(1);
    expect(pressed.borderWidth).toBe(2);
    expect(pressed.backgroundColor).toBeUndefined();
  });

  it('tells its children, which may change with it', async () => {
    const screen = await render(
      <Tap>{({ pressed }) => <Text>{pressed ? 'tenu' : 'libre'}</Text>}</Tap>,
    );

    expect(screen.texts()).toEqual(['libre']);
  });

  it('does not move on a phone that reduces animations, and still changes colour', async () => {
    reducingAnimations(true);
    const screen = await render(<Tap>{open}</Tap>);

    const { pressed } = looks(screen);
    expect(pressed.transform).toBeUndefined();
    expect(pressed.backgroundColor).toBe(semantic.actionSoft);
  });
});

describe('on Android', () => {
  beforeEach(() => jest.replaceProperty(Platform, 'OS', 'android'));

  it('ripples in the colour it takes', async () => {
    const screen = await render(<Tap tint="sunken">{open}</Tap>);

    expect(pressable(screen).props.android_ripple).toEqual({
      color: semantic.sunken,
    });
  });

  it('ticks under the finger when the press changes a state', async () => {
    const vibrate = vibrating();
    const screen = await render(
      <Tap feedback="selection" onPress={onPress}>
        {open}
      </Tap>,
    );

    await screen.press('Ouvrir');

    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(vibrate.mock.calls[0][0]).toBeLessThanOrEqual(20);
  });

  it('does not tick when nothing asks for it: opening a screen is silent', async () => {
    const vibrate = vibrating();
    const screen = await render(<Tap onPress={onPress}>{open}</Tap>);

    await screen.press('Ouvrir');

    expect(vibrate).not.toHaveBeenCalled();
  });
});

describe('when it cannot be pressed', () => {
  it('says so and does nothing', async () => {
    const screen = await render(
      <Tap disabled onPress={onPress}>
        {open}
      </Tap>,
    );

    expect(screen.byRole('button', 'Ouvrir').props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await screen.press('Ouvrir');
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('the pulse under the finger', () => {
  it.each(['selection', 'success', 'warning'] as const)('« %s » is short on Android', (kind) => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const vibrate = vibrating();

    haptic(kind);

    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(vibrate.mock.calls[0][0]).toBeLessThanOrEqual(40);
  });

  it.each(['ios', 'web'] as const)('does nothing on %s, whose only pulse is a long one', (os) => {
    jest.replaceProperty(Platform, 'OS', os);
    const vibrate = vibrating();

    haptic('selection');

    expect(vibrate).not.toHaveBeenCalled();
  });

  it('never breaks what was pressed, on a phone that refuses', () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {
      throw new Error('no motor');
    });

    expect(() => haptic('warning')).not.toThrow();
  });
});

describe('a card', () => {
  const styleOf = (screen: Screen, text: string): ViewStyle => {
    const [card] = screen.root.findAll(
      (node) => (node.type as unknown) === 'View' && node.children.length > 0,
    );
    expect(screen.shows(text)).toBe(true);
    return StyleSheet.flatten(card.props.style as ViewStyle);
  };

  it('is laid flat on the paper: a hairline, no shadow', async () => {
    const screen = await render(
      <Card>
        <Text>Facture 12</Text>
      </Card>,
    );

    const style = styleOf(screen, 'Facture 12');
    expect(style).toMatchObject({
      backgroundColor: semantic.card,
      borderWidth: 1,
      borderColor: semantic.hairline,
      borderRadius: 14,
      padding: 16,
    });
    expect(style.shadowOpacity).toBeUndefined();
    expect(style.elevation).toBeUndefined();
    expect(screen.allByRole('button')).toHaveLength(0);
  });

  it('keeps its accent and the style of its caller', async () => {
    const screen = await render(
      <Card accent={semantic.spark} style={{ marginBottom: 8 }}>
        <Text>Facture 12</Text>
      </Card>,
    );

    expect(styleOf(screen, 'Facture 12')).toMatchObject({
      borderStartWidth: 4,
      borderStartColor: semantic.spark,
      marginBottom: 8,
    });
  });

  it('is a row to press when it opens something', async () => {
    const screen = await render(
      <Card onPress={onPress} accessibilityLabel="Facture 12, à régler">
        <Text>Facture 12</Text>
      </Card>,
    );

    await screen.press('Facture 12, à régler');

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(looks(screen).pressed.backgroundColor).toBe(semantic.actionSoft);
    expect(looks(screen).atRest).toMatchObject({
      borderRadius: 14,
      backgroundColor: semantic.card,
    });
  });
});
