/**
 * The web version in Arabic: a text in Latin letters, and what is typed in a field, start on the
 * side the page is read from.
 * The rules have the same weight, so the last one wins: what matters is their order.
 */
import type { JSX } from 'react';
import { StyleSheet, Text, TextInput } from 'react-native';
import { createSheet } from 'react-native-web/dist/exports/StyleSheet/dom';

// The files that the bundle of the browser takes, which share one style sheet.
jest.mock('react-native', () => jest.requireActual('react-native-web/dist/index'));

const { renderToStaticMarkup } = jest.requireActual<{
  renderToStaticMarkup: (ui: JSX.Element) => string;
}>('react-dom/server');

const { centred } = StyleSheet.create({ centred: { textAlign: 'center' } });
const SIDE = ':where(html[dir="rtl"]) [dir="auto"]{text-align:right;}';

/** The classes that react-native-web gives to a text, or to a field. */
function classesOf(text: JSX.Element): string[] {
  const [, classes = ''] = /class="([^"]+)"/.exec(renderToStaticMarkup(text)) ?? [];
  return classes.split(' ');
}

it.each([
  [
    'text',
    <Text key="text" style={centred}>
      {'Lina'}
    </Text>,
  ],
  // A mark is typed in the middle of its box.
  ['field', <TextInput key="field" defaultValue="12" style={centred} />],
])('comes after what every %s has, and before what a screen asks for', (_, element) => {
  const [everyOne, ...asked] = classesOf(element);
  const inTheMiddle = asked.find((name) => name.startsWith('r-textAlign'));
  // Read last: its place does not depend on when it is read.
  jest.requireActual('../reading-side.web');

  const rules = createSheet().getTextContent().split('\n');
  const placeOf = (start: string) => rules.findIndex((rule) => rule.startsWith(start));

  expect(placeOf(`.${everyOne}{`)).toBeGreaterThan(-1);
  expect(placeOf(SIDE)).toBeGreaterThan(placeOf(`.${everyOne}{`));
  expect(placeOf(`.${inTheMiddle}{text-align:center`)).toBeGreaterThan(placeOf(SIDE));
});

it('lets the example of an empty field read in its own direction', () => {
  // react-native-web gives every field dir="auto", which reads an empty one from left to right.
  expect(renderToStaticMarkup(<TextInput placeholder="مثال" />)).toContain('dir="auto"');
  jest.requireActual('../reading-side.web');

  expect(createSheet().getTextContent()).toContain(
    ':where(html[dir="rtl"]) ::placeholder{unicode-bidi:plaintext;}',
  );
});
