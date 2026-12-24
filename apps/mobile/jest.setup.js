/** The phone of the tests is in French, the language of the texts they look for. */
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'fr' }] }));

/** No navigator is mounted in the tests of a screen: `goBack` of `exits` plays the way out. */
jest.mock('@react-navigation/native', () => {
  const { useIsFocused, useNavigation, usePreventRemove } =
    jest.requireActual('./lib/test-utils/exits');
  return {
    ...jest.requireActual('@react-navigation/native'),
    useIsFocused,
    useNavigation,
    usePreventRemove,
  };
});
