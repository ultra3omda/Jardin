import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { HeaderHeightContext } from '@react-navigation/elements';
import { act, type ReactElement } from 'react';
import { DeviceEventEmitter, Platform, StyleSheet, Text, type ViewStyle } from 'react-native';

import { AboveKeyboard, FormSheet, Picker } from '@klasso/ui-mobile';
import { FormScreen } from '@/components/ui/form-screen';
import { render, type Screen } from '@/lib/test-utils/render';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

/** A page of 800 points, whose lower 300 the keyboard covers. */
const PAGE = { x: 0, y: 0, width: 400, height: 800 };
const KEYBOARD_TOP = 500;
/** Where Android puts a closed keyboard: above the bar of the system, not at the bottom. */
const CLOSED_KEYBOARD_TOP = 752;

const EVENTS = {
  ios: { show: 'keyboardWillShow', hide: 'keyboardWillHide' },
  android: { show: 'keyboardDidShow', hide: 'keyboardDidHide' },
} as const;
type System = keyof typeof EVENTS;

async function moveKeyboard(event: string, screenY: number): Promise<void> {
  const endCoordinates = { screenX: 0, screenY, width: 400, height: 300 };
  await act(async () => {
    DeviceEventEmitter.emit(event, { endCoordinates, duration: 0, easing: 'keyboard' });
  });
}

/** The view that makes room: the first one that listens to its own size. */
const wrapperOf = (screen: Screen) =>
  screen.root.findAll(({ type, props }) => typeof type === 'string' && Boolean(props.onLayout))[0]!;
const roomUnder = (screen: Screen) =>
  StyleSheet.flatten(wrapperOf(screen).props.style as ViewStyle).paddingBottom;

async function layOut(screen: Screen): Promise<void> {
  const onLayout = wrapperOf(screen).props.onLayout as (event: object) => void;
  await act(async () => onLayout({ persist: () => undefined, nativeEvent: { layout: PAGE } }));
}

async function open(system: System, element: ReactElement): Promise<Screen> {
  jest.replaceProperty(Platform, 'OS', system);
  const screen = await render(element);
  await layOut(screen);
  return screen;
}

afterEach(() => jest.restoreAllMocks());

describe.each(['ios', 'android'] as const)('The keyboard, on %s', (system) => {
  const { show, hide } = EVENTS[system];

  it('pushes up what it would hide, then gives the room back', async () => {
    const screen = await open(system, <AboveKeyboard>{null}</AboveKeyboard>);

    await moveKeyboard(show, KEYBOARD_TOP);
    expect(roomUnder(screen)).toBe(300);

    await moveKeyboard(hide, CLOSED_KEYBOARD_TOP);
    expect(roomUnder(screen)).toBe(0);
  });

  it('counts the title bar above a page', async () => {
    const page = (
      <HeaderHeightContext.Provider value={90}>
        <FormScreen>
          <Text>Un champ</Text>
        </FormScreen>
      </HeaderHeightContext.Provider>
    );
    const screen = await open(system, page);

    await moveKeyboard(show, KEYBOARD_TOP);

    expect(roomUnder(screen)).toBe(390);
  });

  it('leaves the buttons of a sheet in sight', async () => {
    const sheet = (
      <FormSheet visible title="Nouvelle classe" onClose={jest.fn()} footer={<Text>Créer</Text>}>
        {null}
      </FormSheet>
    );
    const screen = await open(system, sheet);

    await moveKeyboard(show, KEYBOARD_TOP);

    expect(roomUnder(screen)).toBe(300);
  });

  it('leaves the choices of a list in sight while one is looked for', async () => {
    const options = [{ value: 'cp', label: 'CP-A' }];
    const picker = <Picker label="Classe" value="" onChange={jest.fn()} options={options} />;
    jest.replaceProperty(Platform, 'OS', system);
    const screen = await render(picker);
    await screen.press('Classe. Sélectionner…');
    await layOut(screen);

    await moveKeyboard(show, KEYBOARD_TOP);

    expect(roomUnder(screen)).toBe(300);
  });
});

describe('The pages with fields', () => {
  const ROOT = join(__dirname, '../../../../..');
  const FOLDERS = ['apps/mobile/app', 'apps/mobile/components', 'packages/ui-mobile/src'];
  /** Their only field is the one that searches, at the top; or they are inside a sheet. */
  const NOTHING_TO_HIDE = [
    'apps/mobile/components/canteen/meal-plans-section.tsx',
    'apps/mobile/components/canteen/meals-section.tsx',
    'apps/mobile/components/students/staff-students.tsx',
    'apps/mobile/components/students/student-multi-select.tsx',
    'apps/mobile/components/ui/searchable-list.tsx',
  ];

  const sources = FOLDERS.flatMap((folder) =>
    readdirSync(join(ROOT, folder), { recursive: true, encoding: 'utf8' })
      .filter((name) => name.endsWith('.tsx') && !name.includes('__tests__'))
      .map((name) => join(ROOT, folder, name)),
  );
  const filesWith = (pattern: RegExp) =>
    sources
      .filter((path) => pattern.test(readFileSync(path, 'utf8')))
      .map((path) => relative(ROOT, path).split(sep).join('/'))
      .sort();

  it('are found', () => {
    expect(sources.length).toBeGreaterThan(200);
  });

  it('all make room for the keyboard in the same way', () => {
    expect(filesWith(/\bKeyboardAvoidingView\b/)).toEqual([
      'packages/ui-mobile/src/components/AboveKeyboard.tsx',
    ]);
  });

  it('are above the keyboard', () => {
    const withFields = filesWith(/keyboardShouldPersistTaps/);
    const above = filesWith(/AboveKeyboard\b/);

    expect(withFields.filter((path) => !above.includes(path))).toEqual(NOTHING_TO_HIDE);
  });
});
