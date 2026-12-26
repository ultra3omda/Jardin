/** The one place that draws an icon: what it means is named, never the library it comes from. */
import { Platform, StyleSheet, type ViewStyle } from 'react-native';

import {
  DirectionProvider,
  Icon,
  ThemeProvider,
  buildTheme,
  statusColors,
  type IconName,
} from '@klasso/ui-mobile';
import { ICON_STROKE } from '@klasso/ui-mobile/src/components/Icon';
import { DIRECTIONAL, ICON_DRAWINGS } from '@klasso/ui-mobile/src/components/icon-drawings';
import { iconsIn, type DrawnIcon } from '@/lib/test-utils/drawings';
import { render, type Screen } from '@/lib/test-utils/render';

const NAMES = Object.keys(ICON_DRAWINGS) as IconName[];

/** The one icon of the screen, as Lucide is asked for it. */
function drawing(screen: Screen): DrawnIcon {
  const [only, ...others] = iconsIn(screen.root);
  expect(others).toEqual([]);
  return only;
}

/** What the phone is given to draw: the frame of the drawing, then its lines. */
const HOST_FRAME = 'RNSVGSvgView';
const hostsOf = (screen: Screen) =>
  screen.root.findAll(({ type }) => typeof type === 'string' && type.startsWith('RNSVG'));

afterEach(() => jest.restoreAllMocks());

it.each(NAMES)('« %s » has a drawing, in line and never filled', async (name) => {
  const screen = await render(<Icon name={name} />);

  const [frame, ...lines] = hostsOf(screen);
  expect(drawing(screen).name).toBe(name);
  expect(frame.type).toBe(HOST_FRAME);
  expect(frame.props).toMatchObject({ fill: 'none', strokeWidth: ICON_STROKE });
  expect(lines.length).toBeGreaterThan(0);
});

it('gives each meaning a drawing of its own', () => {
  expect(new Set(Object.values(ICON_DRAWINGS)).size).toBe(NAMES.length);
});

it('draws the way back and the way on as one pair: they stand on each side of a date', () => {
  const { back, forward } = ICON_DRAWINGS;

  expect([back.displayName, forward.displayName]).toEqual(['ChevronLeft', 'ChevronRight']);
});

it('has the line of the website: 2 on the grid of 24 where Lucide draws', () => {
  expect(ICON_STROKE).toBe(2);
});

it('is 20 wide in a line of text, in ink', async () => {
  const screen = await render(<Icon name="calendar" />);

  expect(drawing(screen)).toMatchObject({
    name: 'calendar',
    size: 20,
    color: '#14262e',
    strokeWidth: ICON_STROKE,
  });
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

it('is filled with the colour of its line where it is asked: a sign laid on a picture', async () => {
  const screen = await render(<Icon name="play" color={statusColors.negative.fg} filled />);

  const [frame] = hostsOf(screen);
  const [shape, ...others] = hostsOf(screen).filter(({ props }) => props.d);
  expect(frame.props.fill).toBe(statusColors.negative.fg);
  expect(others).toEqual([]);
  expect(shape.props.stroke).toBeTruthy();
  expect(shape.props.fill).toEqual(shape.props.stroke);
});

describe.each(['ios', 'android'] as const)('next to the word it repeats, on %s', (phone) => {
  it('is not read out', async () => {
    jest.replaceProperty(Platform, 'OS', phone);
    const screen = await render(<Icon name="check" />);

    expect(screen.allByRole('image')).toHaveLength(0);
    expect(screen.texts()).toEqual([]);
    expect(drawing(screen)).toMatchObject({
      accessible: false,
      'aria-hidden': true,
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    });
  });
});

it('is hidden from a screen reader in a browser, in the one way a browser knows', async () => {
  jest.replaceProperty(Platform, 'OS', 'web');
  const screen = await render(<Icon name="check" />);

  const drawn = drawing(screen);
  expect(drawn['aria-hidden']).toBe(true);
  // Written as they are on the page, the three others would be attributes no browser reads.
  expect(Object.keys(drawn)).toEqual(
    expect.not.arrayContaining([
      'accessible',
      'accessibilityElementsHidden',
      'importantForAccessibility',
    ]),
  );
});

it('is an image with a name when it stands alone', async () => {
  const screen = await render(<Icon name="bell" label="Notifications" />);

  expect(screen.allByRole('image', 'Notifications')).toHaveLength(1);
  expect(screen.byRole('image', 'Notifications').props.accessible).toBe(true);
  // The name is on the frame around it: the drawing itself still says nothing.
  expect(drawing(screen)['aria-hidden']).toBe(true);
});

describe('where the page reads from the right', () => {
  const turned = (screen: Screen) =>
    StyleSheet.flatten<ViewStyle>(drawing(screen).style as ViewStyle)?.transform;

  it.each(DIRECTIONAL)('turns « %s » over', async (name) => {
    const screen = await render(
      <DirectionProvider value>
        <Icon name={name} />
      </DirectionProvider>,
    );

    expect(turned(screen)).toEqual([{ scaleX: -1 }]);
  });

  it('keeps the place its screen gave to what it turns over', async () => {
    const screen = await render(
      <DirectionProvider value>
        <Icon name="back" style={{ marginTop: 2 }} />
      </DirectionProvider>,
    );

    expect(StyleSheet.flatten<ViewStyle>(drawing(screen).style as ViewStyle)).toEqual({
      marginTop: 2,
      transform: [{ scaleX: -1 }],
    });
  });

  // The website turns over its arrows and its way out, never a bubble, a megaphone or a page.
  it.each(['clock', 'message', 'megaphone', 'journal', 'document', 'walk'] as const)(
    'leaves « %s » alone, which points nowhere',
    async (name) => {
      const screen = await render(
        <DirectionProvider value>
          <Icon name={name} />
        </DirectionProvider>,
      );

      expect(turned(screen)).toBeUndefined();
    },
  );

  it('turns nothing over from the left', async () => {
    const screen = await render(<Icon name="back" />);

    expect(turned(screen)).toBeUndefined();
  });
});
