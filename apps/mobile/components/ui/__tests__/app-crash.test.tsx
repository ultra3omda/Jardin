jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/lib/launch-screen', () => ({ hideLaunchScreen: jest.fn() }));

import { AppCrash } from '@/components/ui/app-crash';
import i18n from '@/lib/i18n';
import { hideLaunchScreen } from '@/lib/launch-screen';
import { render } from '@/lib/test-utils/render';

afterEach(() => i18n.changeLanguage('fr'));

/** What expo-router shows in the place of the whole app when its frame breaks. */
describe('the app that could not open', () => {
  it.each([
    ['fr', "Klasso n'a pas pu s'ouvrir", 'Réessayer'],
    ['ar', 'تعذّر فتح كلاسو', 'إعادة المحاولة'],
  ])('says so in %s, and can be opened again', async (language, message, button) => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const retry = jest.fn(async () => undefined);
    await i18n.changeLanguage(language);

    const screen = await render(<AppCrash error={new Error('no frame')} retry={retry} />);
    expect(screen.shows(message)).toBe(true);
    await screen.press(button);

    expect(retry).toHaveBeenCalledTimes(1);
    expect(consoleError).toHaveBeenCalledWith('[klasso] app (Error: no frame)');
    consoleError.mockRestore();
  });

  it('takes away the launch screen, which would still hide it', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.mocked(hideLaunchScreen).mockClear();
    await render(<AppCrash error={new Error('no font')} retry={async () => undefined} />);
    expect(hideLaunchScreen).toHaveBeenCalledTimes(1);
    consoleError.mockRestore();
  });
});
