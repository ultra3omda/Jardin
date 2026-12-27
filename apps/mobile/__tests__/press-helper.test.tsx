/** The helper that presses a button in the tests refuses what a finger could not press. */
import { Button } from '@klasso/ui-mobile';

import { buttonNames, close, open, press, RENDER_TIMEOUT_MS } from './support/screen';

jest.setTimeout(RENDER_TIMEOUT_MS);

afterEach(close);

it('presses a button once, though it is made of several pressable parts', async () => {
  const save = jest.fn();
  await open(<Button label="Enregistrer" onPress={save} />);

  await press('Enregistrer');

  expect(buttonNames()).toEqual(['Enregistrer']);
  expect(save).toHaveBeenCalledTimes(1);
});

it.each([
  ['is saving', { loading: true }],
  ['is disabled', { disabled: true }],
])('refuses to press a button that %s', async (_why, state) => {
  const save = jest.fn();
  await open(<Button label="Enregistrer" onPress={save} {...state} />);

  await expect(press('Enregistrer')).rejects.toThrow('The button "Enregistrer" is disabled');
  expect(save).not.toHaveBeenCalled();
});
