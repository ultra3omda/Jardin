import { useEffect, useRef, type RefObject } from 'react';
import type { FieldPath, FieldPathValue, FieldValues, UseFormReturn } from 'react-hook-form';

/**
 * Tells the form what was typed, or filled in by the browser, before React took over the page:
 * otherwise it is on the screen, and lost as soon as the field is drawn again.
 */
export function useEarlyTyping<T extends FieldValues>({
  getValues,
  setValue,
}: UseFormReturn<T>): RefObject<HTMLFormElement> {
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    for (const input of form.current?.querySelectorAll('input') ?? []) {
      const name = input.name as FieldPath<T>;
      if (!input.value || getValues(name) === input.value) continue;
      setValue(name, input.value as FieldPathValue<T, FieldPath<T>>);
    }
  }, [getValues, setValue]);

  return form;
}
