import { useRef } from 'react';

/**
 * The `mutateAsync` of a form, deaf to what is asked while an answer is awaited.
 * On a slow phone the second press of a double tap comes before the button is
 * disabled, and would record the same thing twice. The mutation tells how it ended.
 */
export function useSendOnce<TValues>(
  mutateAsync: (values: TValues) => Promise<unknown>,
): (values: TValues) => void {
  const isWaiting = useRef(false);
  const listenAgain = () => {
    isWaiting.current = false;
  };
  return (values) => {
    if (isWaiting.current) return;
    isWaiting.current = true;
    // Not the callbacks of `mutate`: they are never called once the form is reset.
    mutateAsync(values).then(listenAgain, listenAgain);
  };
}
