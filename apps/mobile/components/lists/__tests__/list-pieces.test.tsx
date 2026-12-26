/** What the lists of people are made of: initials, a tag, the bin of a row, the tabs above. */
import { Platform, Vibration } from 'react-native';

import { DEFAULT_THEME, ThemeProvider, buildTheme, semantic } from '@klasso/ui-mobile';
import { render } from '@/lib/test-utils/render';
import { DeleteButton } from '../delete-button';
import { Initials } from '../initials';
import { SegmentedTabs } from '../segmented-tabs';
import { Tag } from '../tag';

afterEach(() => jest.restoreAllMocks());

type Rendered = Awaited<ReturnType<typeof render>>;

/** Whether these letters are written, in whatever is not read out. */
const writes = (screen: Rendered, letters: string) =>
  screen.root.findAll(({ props }) => props.children === letters).length > 0;

describe('The initials of somebody', () => {
  it('are the first letters of their first name and of their name, in capitals', async () => {
    const screen = await render(<Initials firstName="lina" lastName="ben Ali" />);

    expect(writes(screen, 'LB')).toBe(true);
  });

  it('are one letter for a name written in Arabic: two would join into a word', async () => {
    const screen = await render(<Initials firstName="لينا" lastName="الطرابلسي" />);

    expect(writes(screen, 'ل')).toBe(true);
    expect(writes(screen, 'لا')).toBe(false);
  });

  it('are on the soft colour of the school, never on a colour drawn at random', async () => {
    const ofTheSchool = buildTheme('#7c3aed');
    const disc = (screen: Rendered) =>
      screen.root.findAll(({ type, props }) => type === 'View' && props['aria-hidden'] === true)[0]
        ?.props.style as { backgroundColor: string };

    const plain = await render(<Initials firstName="Ali" lastName="Zouari" />);
    const painted = await render(
      <ThemeProvider value={ofTheSchool}>
        <Initials firstName="Ali" lastName="Zouari" />
      </ThemeProvider>,
    );

    expect(disc(plain).backgroundColor).toBe(DEFAULT_THEME.primaryTint);
    expect(disc(painted).backgroundColor).toBe(ofTheSchool.primaryTint);
  });

  it('are not read out: the name is written next to them', async () => {
    const screen = await render(<Initials firstName="Ali" lastName="Zouari" />);
    const [disc] = screen.root.findAll(({ type }) => type === 'View');

    expect(disc?.props).toMatchObject({
      accessible: false,
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
      'aria-hidden': true,
    });
  });
});

describe('A tag', () => {
  it('is a word on the sunken paper, without a colour of its own', async () => {
    const screen = await render(<Tag label="Contact principal" />);
    const pill = screen.root.findAll(({ type }) => type === 'View')[0]?.props.style as {
      backgroundColor: string;
    };

    expect(screen.texts()).toEqual(['Contact principal']);
    expect(pill.backgroundColor).toBe(semantic.sunken);
  });
});

describe('The bin of a row', () => {
  it('says what it removes, and warns the hand before the question', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const pulse = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
    const ask = jest.fn();
    const screen = await render(<DeleteButton label="Supprimer CP-A" onPress={ask} />);

    await screen.press('Supprimer CP-A');

    expect(ask).toHaveBeenCalledTimes(1);
    expect(pulse.mock.calls).toEqual([[40]]);
  });
});

describe('The tabs above a list', () => {
  it('say which part is shown, and lead to the others', async () => {
    const show = jest.fn();
    const screen = await render(
      <SegmentedTabs
        tabs={[
          { value: 'current', label: 'Élèves actuels' },
          { value: 'archived', label: 'Archivés' },
        ]}
        value="current"
        onChange={show}
      />,
    );
    const isShown = (name: string) =>
      (screen.byRole('tab', name).props.accessibilityState as { selected: boolean }).selected;

    expect([isShown('Élèves actuels'), isShown('Archivés')]).toEqual([true, false]);
    await screen.press('Archivés', 'tab');
    expect(show).toHaveBeenCalledWith('archived');
  });
});
