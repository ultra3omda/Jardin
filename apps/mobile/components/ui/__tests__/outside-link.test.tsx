/** What opens outside the app: a page of the site, a file, a phone number. */
import { Alert, Linking, Platform, Text } from 'react-native';

import { render } from '@/lib/test-utils/render';
import { OutsideLink } from '../outside-link';

const FILE = 'https://files.example.tn/homework/lecture.pdf';
const link = (address: string) => (
  <OutsideLink address={address} accessibilityLabel="Ouvrir la pièce jointe">
    <Text>Pièce jointe</Text>
  </OutsideLink>
);

beforeEach(() => {
  jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
});
afterEach(() => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
});

describe('on a phone', () => {
  it('gives the address to the phone', async () => {
    const screen = await render(link(FILE));

    await screen.press('Ouvrir la pièce jointe', 'link');

    expect(Linking.openURL).toHaveBeenCalledWith(FILE);
  });

  it('says so when the phone has nothing to open it with', async () => {
    jest.mocked(Linking.openURL).mockRejectedValue(new Error('No application'));
    const screen = await render(link(FILE));

    await screen.press('Ouvrir la pièce jointe', 'link');

    expect(Alert.alert).toHaveBeenCalledWith(
      "Cet appareil n'a pas de navigateur pour ouvrir le document.",
    );
  });

  it('says nothing on a tablet without a telephone: the number can still be read', async () => {
    jest.mocked(Linking.openURL).mockRejectedValue(new Error('No application'));
    const screen = await render(link('tel:+21620000002'));

    await screen.press('Ouvrir la pièce jointe', 'link');

    expect(Alert.alert).not.toHaveBeenCalled();
  });
});

describe('in a browser', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'web');
  });

  it('is a true link, which the keyboard follows and another tab opens', async () => {
    const screen = await render(link(FILE));

    const { href, hrefAttrs } = screen.byRole('link', 'Ouvrir la pièce jointe').props;
    expect(href).toBe(FILE);
    expect(hrefAttrs).toEqual({ target: 'blank', rel: 'noopener noreferrer' });
  });

  it('is not opened a second time by the app', async () => {
    const screen = await render(link(FILE));

    await screen.press('Ouvrir la pièce jointe', 'link');

    expect(Linking.openURL).not.toHaveBeenCalled();
  });

  it('calls a number from the same tab', async () => {
    const screen = await render(link('tel:+21620000002'));

    const { href, hrefAttrs } = screen.byRole('link', 'Ouvrir la pièce jointe').props;
    expect(href).toBe('tel:+21620000002');
    expect(hrefAttrs).toBeUndefined();
  });
});
