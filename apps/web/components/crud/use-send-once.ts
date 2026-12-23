import { useRef } from 'react';

type Mutate<TValues> = (values: TValues, options: { onSettled: () => void }) => void;

/**
 * The `mutate` of a form, deaf to what is asked while an answer is awaited.
 * The second click of a double click comes before the button is disabled, and
 * would record the same thing twice.
 */
export function useSendOnce<TValues>(mutate: Mutate<TValues>): (values: TValues) => void {
  const isWaiting = useRef(false);
  return (values) => {
    if (isWaiting.current) return;
    isWaiting.current = true;
    mutate(values, {
      onSettled: () => {
        isWaiting.current = false;
      },
    });
  };
}
