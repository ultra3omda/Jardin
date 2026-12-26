/** The one place that draws an icon: what it means is named, never the font it comes from. */
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, type TextStyle } from 'react-native';

import {
  DirectionProvider,
  Icon,
  ThemeProvider,
  buildTheme,
  statusColors,
} from '@klasso/ui-mobile';
import { DIRECTIONAL, ICON_GLYPHS } from '@klasso/ui-mobile/src/components/icon-glyphs';
import { render, type Screen } from '@/lib/test-utils/render';

const drawing = (screen: Screen) => screen.root.findByType(Ionicons).props;

it('draws every name with a drawing that exists', () => {
  const missing = Object.entries(ICON_GLYPHS).filter(([, glyph]) => !(glyph in Ionicons.glyphMap));

  expect(missing).toEqual([]);
});

it('draws in outline only, as Lucide will', () => {
  const filled = Object.values(ICON_GLYPHS).filter((glyph) => !glyph.endsWith('-outline'));

  expect(filled).toEqual([]);
});

it('is 20 wide in a line of text, in ink', async () => {
  const screen = await render(<Icon name="calendar" />);

  expect(drawing(screen)).toMatchObject({ name: 'calendar-outline', size: 20, color: '#14262e' });
});

it('takes a size, a tone or a colour', async () => {
  const school = buildTheme('#0f172a');
  const screen = await render(
    <ThemeProvider value={school}>
      <Icon name="add" size={24} tone="action" />
    </ThemeProvider>,
  );
  expect(drawing(screen)).toMatchObject({ size: 24, color: school.primaryText });

  const coloured = await render(
    <Icon name="alert" tone="muted" color={statusColors.negative.fg} />,
  );
  expect(drawing(coloured).color).toBe(statusColors.negative.fg);
});

it('is not read out next to the word it repeats', async () => {
  const screen = await render(<Icon name="check" />);

  expect(screen.allByRole('image')).toHaveLength(0);
  expect(screen.texts()).toEqual([]);
  expect(drawing(screen)).toMatchObject({ 'aria-hidden': true, accessibilityElementsHidden: true });
});

it('is an image with a name when it stands alone', async () => {
  const screen = await render(<Icon name="bell" label="Notifications" />);

  expect(screen.allByRole('image', 'Notifications')).toHaveLength(1);
  expect(screen.byRole('image', 'Notifications').props.accessible).toBe(true);
});

describe('where the page reads from the right', () => {
  const turned = (screen: Screen) =>
    StyleSheet.flatten<TextStyle>(drawing(screen).style as TextStyle)?.transform;

  it.each(DIRECTIONAL)('turns « %s » over', async (name) => {
    const screen = await render(
      <DirectionProvider value>
        <Icon name={name} />
      </DirectionProvider>,
    );

    expect(turned(screen)).toEqual([{ scaleX: -1 }]);
  });

  it('leaves alone what points nowhere', async () => {
    const screen = await render(
      <DirectionProvider value>
        <Icon name="clock" />
      </DirectionProvider>,
    );

    expect(turned(screen)).toBeUndefined();
  });

  it('turns nothing over from the left', async () => {
    const screen = await render(<Icon name="back" />);

    expect(turned(screen)).toBeUndefined();
  });
});
