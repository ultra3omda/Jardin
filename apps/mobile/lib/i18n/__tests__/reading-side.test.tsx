/**
 * The web version in Arabic: a text in Latin letters starts on the side the page is read from.
 * The rules have the same weight, so the last one wins: what matters is their order.
 */
import type { JSX } from 'react';
import { StyleSheet, Text } from 'react-native';
import { createSheet } from 'react-native-web/dist/exports/StyleSheet/dom';

// The files that the bundle of the browser takes, which share one style sheet.
jest.mock('react-native', () => jest.requireActual('react-native-web/dist/index'));

const { renderToStaticMarkup } = jest.requireActual<{
  renderToStaticMarkup: (ui: JSX.Element) => string;
}>('react-dom/server');

const { centred } = StyleSheet.create({ centred: { textAlign: 'center' } });
const SIDE = ':where(html[dir="rtl"]) :where(:not(input,textarea))[dir="auto"]{text-align:right;}';

/** The classes that react-native-web gives to a text. */
function classesOf(text: JSX.Element): string[] {
  const [, classes = ''] = /class="([^"]+)"/.exec(renderToStaticMarkup(text)) ?? [];
  return classes.split(' ');
}

it('comes after what every text has, and before what a screen asks for', () => {
  const [everyText, inTheMiddle] = classesOf(<Text style={centred}>Lina</Text>);
  // Read last: its place does not depend on when it is read.
  jest.requireActual('../reading-side.web');

  const rules = createSheet().getTextContent().split('\n');
  const placeOf = (start: string) => rules.findIndex((rule) => rule.startsWith(start));

  expect(placeOf(`.${everyText}{`)).toBeGreaterThan(-1);
  expect(placeOf(SIDE)).toBeGreaterThan(placeOf(`.${everyText}{`));
  expect(placeOf(`.${inTheMiddle}{text-align:center`)).toBeGreaterThan(placeOf(SIDE));
});
