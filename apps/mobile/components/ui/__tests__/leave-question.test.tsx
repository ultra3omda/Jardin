/** Against the real navigation, which decides what a way out is and when it is held. */
jest.unmock('@react-navigation/native');

import {
  BaseNavigationContainer,
  StackActions,
  StackRouter,
  createNavigationContainerRef,
  createNavigatorFactory,
  useNavigationBuilder,
} from '@react-navigation/native';
import { useState } from 'react';
import { Text } from 'react-native';

import '@/lib/i18n';
import { render, useFakeClock, type Screen } from '@/lib/test-utils/render';
import { LeaveQuestion } from '../leave-question';

const QUESTION = 'Quitter sans enregistrer ?';
const LEAVE = 'Quitter sans enregistrer';

type Pages = Pick<Parameters<typeof useNavigationBuilder>[1], 'children'>;

/** A pile of pages without any drawing: only the one on top is shown. */
function Pile(pages: Pages) {
  const { state, descriptors, NavigationContent } = useNavigationBuilder(StackRouter, pages);
  const onTop = state.routes[state.index]!;
  return <NavigationContent>{descriptors[onTop.key]!.render()}</NavigationContent>;
}
const { Navigator, Screen: Page } = createNavigatorFactory(Pile)();

type Work = { isUnsaved: boolean; isSaving?: boolean };
let setWork: (work: Work) => void;

function Form() {
  const [work, change] = useState<Work>({ isUnsaved: false });
  setWork = change;
  return (
    <>
      <Text>Le formulaire</Text>
      <LeaveQuestion {...work} />
    </>
  );
}

/** Opens the form above the list it comes from. */
async function openForm(work: Work) {
  const ways = createNavigationContainerRef<Record<string, undefined>>();
  const screen = await render(
    <BaseNavigationContainer ref={ways}>
      <Navigator>
        <Page name="list">{() => <Text>La liste</Text>}</Page>
        <Page name="form" component={Form} />
        <Page name="file">{() => <Text>La fiche créée</Text>}</Page>
      </Navigator>
    </BaseNavigationContainer>,
  );
  await screen.run(() => ways.dispatch(StackActions.push('form')));
  await become(screen, work);
  return {
    screen,
    goBack: () => screen.run(() => ways.goBack()),
    leadTo: (name: string) => screen.run(() => ways.dispatch(StackActions.replace(name))),
  };
}

const become = (screen: Screen, work: Work) => screen.run(() => setWork(work));

afterEach(() => jest.useRealTimers());

it('lets go of a page with nothing to lose', async () => {
  const { screen, goBack } = await openForm({ isUnsaved: false });

  await goBack();

  expect(screen.texts()).toEqual(['La liste']);
});

it('asks before what was typed is lost, and leaves only when told so', async () => {
  const { screen, goBack } = await openForm({ isUnsaved: true });

  await goBack();
  expect(screen.shows(QUESTION)).toBe(true);
  expect(screen.shows('Le formulaire')).toBe(true);

  await screen.press('Rester');
  expect(screen.texts()).toEqual(['Le formulaire']);

  await goBack();
  await screen.press(LEAVE);
  expect(screen.texts()).toEqual(['La liste']);
});

it('leads to what was just saved, without a question', async () => {
  const { screen, leadTo } = await openForm({ isUnsaved: true, isSaving: true });

  await leadTo('file');
  await become(screen, { isUnsaved: false });

  expect(screen.texts()).toEqual(['La fiche créée']);
});

it('waits a little for what is being saved, then asks, and still leaves once it is saved', async () => {
  useFakeClock();
  const { screen, goBack } = await openForm({ isUnsaved: true, isSaving: true });

  await goBack();
  expect(screen.texts()).toEqual(['Le formulaire']);
  await screen.wait(2_000);
  expect(screen.shows(QUESTION)).toBe(true);

  await become(screen, { isUnsaved: false });
  expect(screen.texts()).toEqual(['La liste']);
});

it('asks as soon as the saving has failed', async () => {
  const { screen, goBack } = await openForm({ isUnsaved: true, isSaving: true });
  await goBack();

  await become(screen, { isUnsaved: true, isSaving: false });

  expect(screen.shows(QUESTION)).toBe(true);
});
