import { useMutation } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { browserTab } from '@/lib/api/__tests__/fake-school-api';
import { useSendOnce } from '../use-send-once';

/** A form whose answers arrive when the test says so. */
function openForm() {
  let answer: { accept: () => void; refuse: (reason: Error) => void } | undefined;
  const request = vi.fn(
    (_text: string) =>
      new Promise<void>((accept, refuse) => {
        answer = { accept, refuse };
      }),
  );
  const { result } = renderHook(
    () => {
      const saving = useMutation({ mutationFn: request });
      return { reset: saving.reset, send: useSendOnce(saving.mutateAsync) };
    },
    { wrapper: browserTab() },
  );
  return {
    request,
    send: (text: string) => act(async () => result.current.send(text)),
    reset: () => act(async () => result.current.reset()),
    accept: () => act(async () => answer?.accept()),
    refuse: () => act(async () => answer?.refuse(new Error('Service indisponible.'))),
  };
}

describe('What a form sends', () => {
  it('leaves once as long as the answer is awaited', async () => {
    const form = openForm();
    await form.send('Lecture');
    await form.send('Lecture');
    expect(form.request).toHaveBeenCalledTimes(1);

    await form.accept();
    await form.send('Calcul');
    expect(form.request).toHaveBeenCalledTimes(2);
  });

  it('can be sent again after a failure', async () => {
    const form = openForm();
    await form.send('Lecture');
    await form.refuse();

    await form.send('Lecture');
    expect(form.request).toHaveBeenCalledTimes(2);
  });

  it('can be sent again when the form was reset before the answer came', async () => {
    const form = openForm();
    await form.send('Lecture');
    await form.reset();
    await form.accept();

    await form.send('Calcul');
    expect(form.request).toHaveBeenCalledTimes(2);
  });
});
