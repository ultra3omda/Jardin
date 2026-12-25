/** What a form of the phone sends, when its button is pressed more than once. */
import { useMutation } from '@tanstack/react-query';

import { Button } from '@klasso/ui-mobile';
import { useSendOnce } from '@/lib/api/use-send-once';
import { WithQueries } from '@/lib/test-utils/queries';
import { render, type Screen } from '@/lib/test-utils/render';

/** The first render of a file loads React Native itself, which is slow on a cold cache. */
jest.setTimeout(60_000);

function Form({ request }: { request: () => Promise<void> }) {
  const saving = useMutation({ mutationFn: request });
  const send = useSendOnce<void>(saving.mutateAsync);
  return (
    <>
      <Button label="Envoyer" onPress={() => send()} />
      <Button label="Recommencer" onPress={() => saving.reset()} />
    </>
  );
}

/** A form whose answers arrive when the test says so. */
async function openForm() {
  let answer: { accept: () => void; refuse: (reason: Error) => void } | undefined;
  const request = jest.fn(
    () =>
      new Promise<void>((accept, refuse) => {
        answer = { accept, refuse };
      }),
  );
  const screen: Screen = await render(
    <WithQueries>
      <Form request={request} />
    </WithQueries>,
  );
  return {
    request,
    screen,
    accept: () => screen.run(() => answer?.accept()),
    refuse: () => screen.run(() => answer?.refuse(new Error('Service indisponible.'))),
  };
}

it('leaves once as long as the answer is awaited', async () => {
  const { request, screen, accept } = await openForm();
  await screen.press('Envoyer');
  await screen.press('Envoyer');
  expect(request).toHaveBeenCalledTimes(1);

  await accept();
  await screen.press('Envoyer');
  expect(request).toHaveBeenCalledTimes(2);
});

it('can be sent again after a failure', async () => {
  const { request, screen, refuse } = await openForm();
  await screen.press('Envoyer');
  await refuse();

  await screen.press('Envoyer');
  expect(request).toHaveBeenCalledTimes(2);
});

it('can be sent again when the form was reset before the answer came', async () => {
  const { request, screen, accept } = await openForm();
  await screen.press('Envoyer');
  await screen.press('Recommencer');
  await accept();

  await screen.press('Envoyer');
  expect(request).toHaveBeenCalledTimes(2);
});
