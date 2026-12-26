/** What people wrote, as the web version of the app gives it to the browser. */
jest.mock('react-native', () => jest.requireActual('react-native-web'));
// The texts of the design system come with the rest of it, which asks the phone for its edges.
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaInsetsContext: jest.requireActual<typeof import('react')>('react').createContext(null),
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
// The pulses too. Jest reads the files of a phone, and those of expo-modules-core look for the
// native side of React Native, which its web version above does not have: nine warnings.
jest.mock('expo-haptics', () => ({ NotificationFeedbackType: {} }));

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

it('is a text of the design system for a screen that names its role', () => {
  const html = renderToStaticMarkup(
    <WrittenText variant="hint" tone="muted">
      {'Départ à 8 h.\nالانطلاق على الساعة 8.'}
    </WrittenText>,
  );

  expect(html).toContain('dir="auto"');
  expect(html).toContain('unicode-bidi:plaintext');
  expect(html).toContain('font-size:14px');
});
