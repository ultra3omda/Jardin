/** The shared Button carries every main action of the app: login, save, publish. */
import { ActivityIndicator, StyleSheet, type TextStyle, type ViewStyle } from 'react-native';

import { Button, ThemeProvider, buildTheme, semantic, statusColors } from '@klasso/ui-mobile';
import { render, type Screen } from '@/lib/test-utils/render';

it('is announced as a button with its label, and can be activated', async () => {
  const onPress = jest.fn();
  const screen = await render(<Button label="Se connecter" onPress={onPress} />);

  await screen.press('Se connecter');

  expect(onPress).toHaveBeenCalledTimes(1);
});

it('is announced as busy while loading, and cannot be activated twice', async () => {
  const onPress = jest.fn();
  const screen = await render(<Button label="Publier" loading onPress={onPress} />);

  expect(screen.byRole('button', 'Publier').props.accessibilityState).toMatchObject({
    busy: true,
    disabled: true,
  });
  await screen.press('Publier');
  expect(onPress).not.toHaveBeenCalled();
});

it('lets a caller give a more precise name and role', async () => {
  const screen = await render(
    <Button
      label="Ouvrir"
      accessibilityLabel="Ouvrir la facture 12"
      accessibilityRole="link"
      onPress={jest.fn()}
    />,
  );

  expect(screen.allByRole('button')).toHaveLength(0);
  expect(screen.allByRole('link', 'Ouvrir la facture 12')).toHaveLength(1);
});

describe('how it looks', () => {
  /** The element that is pressed, before the phone draws it: its style still waits for a finger. */
  const pressable = (screen: Screen) =>
    screen.root.findAll((node) => typeof node.props.style === 'function').slice(-1)[0];
  const styleOf = (screen: Screen, pressed = false): ViewStyle =>
    StyleSheet.flatten(
      (pressable(screen).props.style as (state: { pressed: boolean }) => ViewStyle)({ pressed }),
    );
  const labelOf = (screen: Screen, label: string): TextStyle => {
    const [text] = screen.root.findAll(
      ({ type, children }) => (type as unknown) === 'Text' && children.includes(label),
    );
    return StyleSheet.flatten(text.props.style as TextStyle);
  };

  it('is 48 high at least, with the corners of a control, and no shadow', async () => {
    const screen = await render(<Button label="Enregistrer" />);

    const style = styleOf(screen);
    expect(style).toMatchObject({ minHeight: 48, borderRadius: 10 });
    expect(style.shadowOpacity).toBeUndefined();
    expect(style.elevation).toBeUndefined();
  });

  it('is filled with the colour of the school, and darker under the finger', async () => {
    const school = buildTheme('#facc15');
    const screen = await render(
      <ThemeProvider value={school}>
        <Button label="Enregistrer" />
      </ThemeProvider>,
    );

    expect(styleOf(screen).backgroundColor).toBe(school.primary);
    expect(labelOf(screen, 'Enregistrer').color).toBe(school.onPrimary);
    const pressed = styleOf(screen, true);
    expect(pressed.backgroundColor).toBe(school.primaryDark);
    expect(pressed.transform).toEqual([{ scale: 0.98 }]);
  });

  it.each([
    ['secondary', semantic.card, semantic.sunken],
    ['ghost', 'transparent', semantic.actionSoft],
    ['danger', statusColors.negative.solid, undefined],
  ] as const)('« %s » answers to the finger too', async (variant, atRest, underFinger) => {
    const screen = await render(<Button label="Annuler" variant={variant} />);

    expect(styleOf(screen).backgroundColor).toBe(atRest);
    const pressed = styleOf(screen, true).backgroundColor;
    expect(pressed).not.toBe(atRest);
    if (underFinger) expect(pressed).toBe(underFinger);
  });

  it('says by its colour that it cannot be pressed, never by fading', async () => {
    const onPress = jest.fn();
    const screen = await render(<Button label="Enregistrer" disabled onPress={onPress} />);

    const style = styleOf(screen);
    expect(style.backgroundColor).toBe(semantic.sunken);
    expect(style.opacity).toBeUndefined();
    expect(labelOf(screen, 'Enregistrer').color).toBe(semantic.textDisabled);
    expect(screen.byRole('button', 'Enregistrer').props.accessibilityState).toMatchObject({
      disabled: true,
    });
    await screen.press('Enregistrer');
    expect(onPress).not.toHaveBeenCalled();
  });

  it('keeps its width and its colour while loading: the label stays, unseen, under a wheel', async () => {
    const screen = await render(<Button label="Enregistrer" loading />);

    expect(styleOf(screen).backgroundColor).toBe(semantic.action);
    expect(styleOf(screen).opacity).toBeUndefined();
    expect(screen.texts()).toEqual(['Enregistrer']);
    expect(labelOf(screen, 'Enregistrer').color).toBe('transparent');
    const wheel = screen.root.findByType(ActivityIndicator);
    expect(wheel.props).toMatchObject({ size: 'small', color: '#ffffff' });
  });

  it('shows no wheel when nothing is on its way', async () => {
    const screen = await render(<Button label="Enregistrer" />);

    expect(screen.root.findAll((node) => node.type === ActivityIndicator)).toHaveLength(0);
  });
});
