/** The day of a child, from top to bottom as it happened: what a parent reads of the journal. */
import { USUAL_MEALS, USUAL_NAPS } from '@ecole-saas/shared';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';

import { statusColors } from '@klasso/ui-mobile';
import { ICON_GLYPHS } from '@klasso/ui-mobile/src/components/icon-glyphs';
import { DayThread, DayThreadSkeleton } from '@/components/school-life/day-thread';
import type { ChildMood, DailyLogEntry } from '@/lib/api/journal';
import i18n from '@/lib/i18n';
import { render, type Screen } from '@/lib/test-utils/render';

const EMPTY: DailyLogEntry = {
  id: 'e1',
  studentId: 's1',
  studentName: 'Adam Zouari',
  date: '2026-12-25',
  meals: null,
  nap: null,
  mood: null,
  bathroom: null,
  activitiesNote: null,
  generalNote: null,
  photoUrl: null,
  authorId: 'educator',
  createdAt: '2026-12-25T15:00:00.000Z',
  updatedAt: '2026-12-25T15:00:00.000Z',
};

const day = (told: Partial<DailyLogEntry>) => ({ ...EMPTY, ...told });

/** What is drawn on the screen, and not the components that draw it. */
const drawn = (screen: Screen, testID: string) =>
  screen.root.findAll((node) => typeof node.type === 'string' && node.props.testID === testID);

const stations = (screen: Screen) =>
  screen.root
    .findAll(
      (node) => typeof node.type === 'string' && /^station-/.test(String(node.props.testID ?? '')),
    )
    .map((node) => String(node.props.testID).replace('station-', ''));

const said = (screen: Screen, station: string) =>
  drawn(screen, `station-${station}`)[0]?.props.accessibilityLabel as string | undefined;

const styleOf = <T,>(node: { props: { style?: unknown } }) =>
  StyleSheet.flatten<T>(node.props.style as T);

/** The drawings of the thread, as the icon font is asked for them. */
const icons = (screen: Screen) =>
  screen.root.findAll((node) => (node.type as unknown) === Ionicons);

const EMOJI = /\p{Extended_Pictographic}/u;

afterEach(async () => {
  await i18n.changeLanguage('fr');
});

describe('a meal', () => {
  it.each([
    [USUAL_MEALS[0], 4, 'A tout mangé'],
    [USUAL_MEALS[1], 2, 'A mangé la moitié'],
    [USUAL_MEALS[2], 1, 'A peu mangé'],
    [USUAL_MEALS[3], 0, "N'a pas mangé"],
  ])('« %s » draws a gauge with %i segments out of four', async (meals, filled, words) => {
    const screen = await render(<DayThread entry={day({ meals })} />);

    expect(drawn(screen, 'gauge-segment')).toHaveLength(4);
    expect(
      drawn(screen, 'gauge-segment').filter(
        (segment) => styleOf<ViewStyle>(segment).backgroundColor === statusColors.neutral.dot,
      ),
    ).toHaveLength(filled);
    expect(screen.texts()).toContain(words);
  });

  it('typed in other words is shown as it is, without a gauge', async () => {
    const screen = await render(<DayThread entry={day({ meals: 'Purée, puis une compote' })} />);

    expect(screen.texts()).toEqual(['Repas', 'Purée, puis une compote']);
    expect(drawn(screen, 'gauge-segment')).toEqual([]);
  });

  it.each(['constructor', 'toString', '__proto__'])(
    'typed as « %s » is still a free text, shown as it is written',
    async (typed) => {
      const screen = await render(<DayThread entry={day({ meals: typed, nap: typed })} />);

      expect(screen.texts()).toEqual(['Repas', typed, 'Sieste', typed]);
      expect(drawn(screen, 'gauge-segment')).toEqual([]);
      expect(drawn(screen, 'nap-bar')).toEqual([]);
    },
  );

  it('is a quantity: not eating is to watch, and never red', async () => {
    const screen = await render(
      <DayThread entry={day({ meals: USUAL_MEALS[3], nap: USUAL_NAPS[0] })} />,
    );

    const colours = screen.root
      .findAll((node) => (node.type as unknown) === 'Text')
      .map((text) => styleOf<TextStyle>(text).color);
    expect(colours).toContain(statusColors.caution.fg);
    expect(colours).not.toContain(statusColors.negative.fg);
    expect(icons(screen).map((icon) => icon.props.color as string)).not.toContain(
      statusColors.negative.fg,
    );
  });
});

describe('a nap', () => {
  it.each([
    [USUAL_NAPS[0], '0%', "N'a pas dormi"],
    [USUAL_NAPS[1], '20%', 'A dormi 30 min'],
    [USUAL_NAPS[2], '40%', 'A dormi 1 h'],
    [USUAL_NAPS[3], '60%', 'A dormi 1 h 30'],
    [USUAL_NAPS[4], '80%', 'A dormi 2 h'],
    [USUAL_NAPS[5], '100%', 'A dormi plus de 2 h'],
  ])('« %s » draws a bar filled to %s', async (nap, width, words) => {
    const screen = await render(<DayThread entry={day({ nap })} />);

    expect(drawn(screen, 'nap-bar')).toHaveLength(1);
    expect(styleOf<ViewStyle>(drawn(screen, 'nap-bar-fill')[0]!).width).toBe(width);
    expect(screen.texts()).toContain(words);
  });

  it('typed in other words is shown as it is, without a bar', async () => {
    const screen = await render(<DayThread entry={day({ nap: 'Un petit quart d’heure' })} />);

    expect(screen.texts()).toEqual(['Sieste', 'Un petit quart d’heure']);
    expect(drawn(screen, 'nap-bar')).toEqual([]);
  });
});

describe('a mood', () => {
  it.each([
    ['HAPPY', 'Joyeux', 'smile'],
    ['CALM', 'Calme', 'leaf'],
    ['TIRED', 'Fatigué', 'bed'],
    ['UPSET', 'Contrarié', 'frown'],
    ['SICK', 'Souffrant', 'thermometer'],
  ] as const)(
    '« %s » is a drawing and the word « %s », never an emoji',
    async (mood, word, icon) => {
      const screen = await render(<DayThread entry={day({ mood: mood as ChildMood })} />);

      expect(screen.texts()).toEqual([word]);
      expect(icons(screen).map((icon) => icon.props.name as string)).toEqual([ICON_GLYPHS[icon]]);
      expect(screen.texts().filter((text) => EMOJI.test(text))).toEqual([]);
    },
  );

  it.each([
    ['UPSET', statusColors.caution.fg],
    ['SICK', statusColors.negative.fg],
  ] as const)('« %s » alone takes a colour', async (mood, colour) => {
    const screen = await render(<DayThread entry={day({ mood })} />);
    const calm = await render(<DayThread entry={day({ mood: 'TIRED' })} />);

    expect(screen.root.findByType(Ionicons).props.color).toBe(colour);
    expect(Object.values(statusColors).map(({ fg }) => fg)).not.toContain(
      calm.root.findByType(Ionicons).props.color,
    );
  });
});

it('shows a mood it does not know as it is stored, without the face of another', async () => {
  const screen = await render(<DayThread entry={day({ mood: 'EXCITED' as ChildMood })} />);

  expect(screen.texts()).toEqual(['EXCITED']);
  expect(icons(screen).map((icon) => icon.props.name as string)).toEqual([ICON_GLYPHS.info]);
});

describe('the thread', () => {
  const FULL = day({
    meals: USUAL_MEALS[1],
    nap: USUAL_NAPS[5],
    mood: 'CALM',
    bathroom: 'Deux fois',
    activitiesNote: 'Peinture',
    generalNote: 'Une belle journée.',
    photoUrl: 'https://assets.klasso.test/journal/adam.jpg',
  });

  it('tells the day in the order it happened', async () => {
    const screen = await render(<DayThread entry={FULL} presence="PRESENT" />);

    expect(stations(screen)).toEqual([
      'presence',
      'activities',
      'meals',
      'nap',
      'mood',
      'bathroom',
      'note',
      'photo',
    ]);
  });

  it('shows nothing for what nobody wrote', async () => {
    const screen = await render(<DayThread entry={day({ generalNote: 'A bien joué.' })} />);

    expect(stations(screen)).toEqual(['note']);
    expect(screen.texts()).toEqual(['Mot du jour', 'A bien joué.']);
  });

  it('leaves out a photo that is not an address of the web', async () => {
    const screen = await render(<DayThread entry={day({ photoUrl: 'javascript:alert(1)' })} />);

    expect(stations(screen)).toEqual([]);
  });

  it('says each station to a screen reader, with what it is about', async () => {
    const screen = await render(<DayThread entry={FULL} presence="LATE" />);

    expect(said(screen, 'presence')).toBe('Présence : Retard');
    expect(said(screen, 'meals')).toBe('Repas : A mangé la moitié');
    expect(said(screen, 'nap')).toBe('Sieste : A dormi plus de 2 h');
    expect(said(screen, 'mood')).toBe('Humeur : Calme');
    expect(said(screen, 'bathroom')).toBe('Propreté : Deux fois');
    expect(said(screen, 'note')).toBe('Mot du jour : Une belle journée.');
    expect(
      screen.allByRole('image', 'Photo du jour : Adam Zouari, vendredi 25 décembre 2026'),
    ).toHaveLength(1);
  });

  it('opens on the absence of a child who did not come', async () => {
    const screen = await render(<DayThread entry={EMPTY} presence="ABSENT" />);

    expect(screen.texts()).toEqual(["Absent aujourd'hui"]);
    expect(screen.root.findByType(Ionicons).props.color).toBe(statusColors.negative.fg);
  });

  it('opens on the excuse of a child who is away with one: no tick, and no alarm', async () => {
    const screen = await render(<DayThread entry={EMPTY} presence="EXCUSED" />);

    expect(screen.texts()).toEqual(['Excusé']);
    expect(icons(screen).map((icon) => icon.props.name as string)).toEqual([ICON_GLYPHS.minus]);
    expect(Object.values(statusColors).map(({ bg }) => bg)).not.toContain(
      styleOf<ViewStyle>(drawn(screen, 'station-presence')[0]!).backgroundColor,
    );
  });

  it('speaks the language of the reader, whatever the one of the writer', async () => {
    await i18n.changeLanguage('ar');

    const screen = await render(
      <DayThread entry={day({ meals: USUAL_MEALS[1], nap: USUAL_NAPS[4] })} />,
    );

    expect(screen.texts()).toEqual(['أكل نصف وجبته', 'نام ساعتين']);
  });

  it('is only read by a parent: nothing in it is pressed', async () => {
    const screen = await render(<DayThread entry={FULL} presence="PRESENT" />);

    expect(screen.allByRole('button')).toEqual([]);
  });

  it('opens the choice of a station where the educator writes', async () => {
    const opened: string[] = [];
    const screen = await render(
      <DayThread entry={FULL} onStation={(station) => opened.push(station)} />,
    );

    await screen.press('Repas : A mangé la moitié');
    await screen.press('Humeur : Calme');

    expect(opened).toEqual(['meals', 'mood']);
  });
});

it('waits in the shape of a thread: five stations', async () => {
  const screen = await render(<DayThreadSkeleton />);

  expect(drawn(screen, 'station-skeleton')).toHaveLength(5);
});
