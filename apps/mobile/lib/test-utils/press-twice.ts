import type { Screen } from './render';

/** Two presses before the screen is drawn again, as with a double tap on a slow phone. */
export async function pressTwice(screen: Screen, name: string): Promise<void> {
  const { onClick } = screen.byRole('button', name).props as { onClick: (event: object) => void };
  const event = { stopPropagation: () => undefined };
  await screen.run(() => {
    onClick(event);
    onClick(event);
  });
}
