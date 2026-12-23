/** The shared Button carries every main action of the app: login, save, publish. */
import { Button } from '@klasso/ui-mobile';
import { render } from '@/lib/test-utils/render';

it('is announced as a button with its label, and can be activated', async () => {
  const onPress = jest.fn();
  const screen = await render(<Button label="Se connecter" onPress={onPress} />);

  await screen.press('Se connecter');

  expect(onPress).toHaveBeenCalledTimes(1);
});

it('is announced as busy while loading, and cannot be activated twice', async () => {
  const onPress = jest.fn();
  const screen = await render(<Button label="Publier" loading onPress={onPress} />);

  expect(screen.byRole('button', 'Publier').props.accessibilityState).toMatchObject({
    busy: true,
    disabled: true,
  });
  await screen.press('Publier');
  expect(onPress).not.toHaveBeenCalled();
});

it('lets a caller give a more precise name and role', async () => {
  const screen = await render(
    <Button
      label="Ouvrir"
      accessibilityLabel="Ouvrir la facture 12"
      accessibilityRole="link"
      onPress={jest.fn()}
    />,
  );

  expect(screen.allByRole('button')).toHaveLength(0);
  expect(screen.allByRole('link', 'Ouvrir la facture 12')).toHaveLength(1);
});
