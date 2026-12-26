/** The one thing that is pressed: it answers under the finger, on an iPhone as on Android. */
import { AccessibilityInfo, Platform, Text } from 'react-native';

import { Tap, ThemeProvider, buildTheme, semantic } from '@klasso/ui-mobile';
import { looks, pressable } from '@/lib/test-utils/pressed-look';
import { pulses } from '@/lib/test-utils/pulses';
import { render } from '@/lib/test-utils/render';

const onPress = jest.fn();
const open = <Text>Ouvrir</Text>;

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
});

describe.each(['ios', 'android'] as const)('under the finger, on %s', (phone) => {
  it('ticks when the press changes a state', async () => {
    const felt = pulses(phone);
    const screen = await render(
      <Tap feedback="selection" onPress={onPress}>
        {open}
      </Tap>,
    );

    await screen.press('Ouvrir');

    expect(felt).toEqual(['selection']);
  });

  it('does not tick when nothing asks for it: opening a screen is silent', async () => {
    const felt = pulses(phone);
    const screen = await render(<Tap onPress={onPress}>{open}</Tap>);

    await screen.press('Ouvrir');

    expect(felt).toEqual([]);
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
