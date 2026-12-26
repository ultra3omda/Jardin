/** The card of the app: laid flat on the paper, and a row to press when it opens something. */
import { StyleSheet, Text, type ViewStyle } from 'react-native';

import { Card, semantic } from '@klasso/ui-mobile';
import { looks } from '@/lib/test-utils/pressed-look';
import { render, type Screen } from '@/lib/test-utils/render';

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
  const onPress = jest.fn();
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
