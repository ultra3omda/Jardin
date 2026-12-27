/**
 * In the app, NativeWind wraps every `Pressable`. Its wrapper empties a style given as a function:
 * a button was once drawn as a bare text. The tests run without the wrapper, so this one puts it on.
 */
import { Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';

import { Button, Tap, semantic } from '@klasso/ui-mobile';
import { render, type Screen } from '@/lib/test-utils/render';

// As `wrap-jsx` of react-native-css-interop does at the first element, outside the tests.
require('react-native-css-interop/dist/runtime/components');

const styleOf = (screen: Screen, name: string): ViewStyle =>
  StyleSheet.flatten(screen.byRole('button', name).props.style as ViewStyle) ?? {};

it('the wrapper is on: a bare Pressable loses the style it computes', async () => {
  const screen = await render(
    <Pressable accessibilityRole="button" style={() => ({ borderWidth: 3 })}>
      <Text>Nu</Text>
    </Pressable>,
  );

  expect(styleOf(screen, 'Nu').borderWidth).toBeUndefined();
});

it('a Tap keeps its style', async () => {
  const screen = await render(
    <Tap style={({ pressed }) => ({ borderWidth: pressed ? 2 : 3 })}>
      <Text>Ouvrir</Text>
    </Tap>,
  );

  expect(styleOf(screen, 'Ouvrir')).toMatchObject({ borderWidth: 3, minHeight: 48 });
});

it('a Button keeps its background', async () => {
  const screen = await render(<Button label="Enregistrer" />);

  expect(styleOf(screen, 'Enregistrer').backgroundColor).toBe(semantic.action);
});
