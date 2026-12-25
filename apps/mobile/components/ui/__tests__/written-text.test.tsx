/** What people wrote, as the web version of the app gives it to the browser. */
jest.mock('react-native', () => jest.requireActual('react-native-web'));

import type { ReactElement } from 'react';

import { WrittenText } from '../written-text';

const { renderToStaticMarkup } = jest.requireActual<{
  renderToStaticMarkup: (element: ReactElement) => string;
}>('react-dom/server');

it('lets each paragraph run its own way', () => {
  const html = renderToStaticMarkup(
    <WrittenText style={{ fontSize: 14 }}>{'Départ à 8 h.\nالانطلاق على الساعة 8.'}</WrittenText>,
  );

  expect(html).toContain('dir="auto"');
  expect(html).toContain('unicode-bidi:plaintext');
  expect(html).toContain('font-size:14px');
});
