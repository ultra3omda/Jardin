/** The phone of the tests is in French, the language of the texts they look for. */
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'fr' }] }));
